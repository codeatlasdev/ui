<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { ArrowLeft, X } from '@lucide/svelte';
  import { untrack, type Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { masterDetail } from '../../i18n/groups/masterDetail.js';
  import { keyboardAware } from '../../actions/keyboard-aware.js';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import { openLayer, type LayerOptions } from '../../primitives/index.js';
  import IconButton from '../Button/IconButton.svelte';
  import { storageGet, storageSet } from '../../utils/local-storage.js';
  const t = useMessages(masterDetail);

  /**
   * MasterDetail: a list and the detail of the selected row (an inbox: conversations and the
   * thread). One component for every width, with no `responsive.width` branch.
   *
   * - Wide: the master (fixed `listWidth`) next to the detail; `empty` shows until a row is selected.
   * - Narrow: the master fills the container; the detail becomes a full-screen modal layer (the
   *   same registration as MobilePane: Escape and the back button close it, focus returns to the
   *   row, and with the overlay-history bridge the browser's Back closes it) while `selected` is set.
   *
   * - Three regions: pass `aside` (a context panel) and it sits to the right of the detail while the container
   *   holds `listWidth + detailMin + asideWidth` (`mode` is `three`); below that it is a drawer you open with
   *   `asideOpen` (`two`, `one`). Every column keeps its width whatever is selected or closed: the aside column
   *   stays reserved (`reserve`), so opening or closing a row never moves the list or the detail.
   *
   * The detail is ONE DOM node: the split is a container query, so the first paint is right (no
   * flash of the squeezed desktop layout) and a draft in the composer survives crossing the
   * breakpoint. The breakpoint is measured on the component's own width, so it works inside a
   * shell with a panel.
   *
   *   <MasterDetail bind:selected={id} detailTitle={name}>
   *     {#snippet master()}<ConversationList … />{/snippet}
   *     {#snippet detail()}<Thread … />{/snippet}
   *     {#snippet empty()}<EmptyState title="Select a conversation" />{/snippet}
   *   </MasterDetail>
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onresize' | 'class'> {
    /** Id of the selected row, or `null`. Bindable: the back button and Escape set it to `null`. */
    selected?: string | null;
    /** Container width from which the two columns show: `sm` 600px, `expanded` 840px, `md` 900px, `lg` 1200px. @default 'md' */
    breakpoint?: 'sm' | 'expanded' | 'md' | 'lg';
    /** Width of the master column when wide. @default '22rem' */
    listWidth?: string;
    /** Header title and accessible name of the narrow pane. */
    detailTitle?: string;
    /** Called after the back button or Escape closes the narrow pane. */
    onback?: () => void;
    /** Wide only: a splitter between the columns (drag, or Left/Right arrow keys). */
    resizable?: boolean;
    /** Give the narrow pane a browser-history entry under the overlay-history bridge. @default true */
    history?: boolean;
    /** Accessible name of the master region. */
    masterLabel?: string;
    /** `localStorage` key: the list width (px) a drag or key press leaves is saved there and restored on mount. Needs `resizable`. */
    persist?: string;
    /** Called with the list width in px when a drag or key press settles. */
    onresize?: (px: number) => void;
    /** A context panel to the right of the detail, rendered only while a row is selected. */
    aside?: Snippet;
    /** Width of the aside column when `three`, and of the drawer. Any CSS length. @default '20rem' */
    asideWidth?: string;
    /** Smallest the detail may get before the aside leaves its column for a drawer. Any CSS length. @default '24rem' */
    detailMin?: string;
    /**
     * `three`: the aside shows in its column unless this is `false`. `two` / `one`: the aside is a drawer that
     * opens only while this is `true` (Escape, Back and the scrim set it to `false`). Bindable.
     */
    asideOpen?: boolean;
    /** Header title and accessible name of the aside. */
    asideTitle?: string;
    /** `three`: keep the aside column (blank) while it is closed or no row is selected, so nothing moves. @default true */
    reserve?: boolean;
    /** The layout in use: `three` (list, detail, aside), `two` (list, detail) or `one` (list, then a full-screen detail). Bindable, read-only. */
    mode?: 'three' | 'two' | 'one';
    /** Called when `mode` changes (and once on mount with the measured mode). */
    onmodechange?: (mode: 'three' | 'two' | 'one') => void;
    master: Snippet;
    detail: Snippet;
    /** Wide only: shown in the detail column while nothing is selected. */
    empty?: Snippet;
    class?: string;
  }

  let {
    selected = $bindable(null),
    breakpoint = 'md',
    listWidth = '22rem',
    detailTitle = '',
    onback,
    resizable = false,
    history = true,
    masterLabel,
    persist,
    onresize,
    aside,
    asideWidth = '20rem',
    detailMin = '24rem',
    asideOpen = $bindable(),
    asideTitle = '',
    reserve = true,
    mode = $bindable('two'),
    onmodechange,
    master,
    detail,
    empty,
    class: className = '',
    ...rest
  }: Props = $props();

  const MIN: Record<'sm' | 'expanded' | 'md' | 'lg', number> = { sm: 600, expanded: 840, md: 900, lg: 1200 };

  let root = $state<HTMLElement>();
  let pane = $state<HTMLDialogElement>();
  let width = $state(0);
  // A persisted width (px) wins over `listWidth` once restored; a number below the floor is a stale or hand-edited value.
  let dragWidth = $state<number | undefined>(
    untrack(() => {
      const saved = persist ? storageGet<unknown>(persist, null) : null;
      return typeof saved === 'number' && Number.isFinite(saved) && saved >= 160 ? saved : undefined;
    })
  );
  function settle() {
    if (dragWidth === undefined) return;
    const px = Math.round(dragWidth);
    if (persist) storageSet(persist, px);
    onresize?.(px);
  }
  let probe = $state<HTMLElement>();
  let asideEl = $state<HTMLDialogElement>();
  // list + detailMin + aside in px, measured on a hidden element so rem, px and clamp() all resolve.
  let threePx = $state(Number.POSITIVE_INFINITY);
  const wide = $derived(width >= MIN[breakpoint]);
  const hasDetail = $derived(selected !== null && selected !== undefined);
  const modal = $derived(!wide && hasDetail);
  const measured = $derived(!wide ? 'one' : aside && width >= threePx ? 'three' : 'two');
  const splitId = $props.id();
  const asideId = `${splitId}-aside`;

  // The aside is a column, a drawer or hidden; the DOM node is the same in all three.
  const asideState = $derived(
    !aside || !hasDetail
      ? 'closed'
      : measured === 'three'
        ? asideOpen === false
          ? 'closed'
          : 'inline'
        : asideOpen === true
          ? 'drawer'
          : 'closed'
  );
  // The column exists in `three` while it shows, and stays (blank) when `reserve` is on.
  const asideColumn = $derived(measured === 'three' && (reserve || asideState === 'inline'));

  $effect(() => {
    if (mode === measured) return;
    mode = measured;
    onmodechange?.(measured);
  });

  $effect(() => {
    if (!root) return;
    width = root.getBoundingClientRect().width;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === root) width = entry.contentRect.width;
        else threePx = entry.target.getBoundingClientRect().width;
      }
    });
    ro.observe(root);
    if (probe) {
      threePx = probe.getBoundingClientRect().width;
      ro.observe(probe);
    }
    return () => ro.disconnect();
  });

  function close() {
    selected = null;
    onback?.();
  }

  /**
   * A pane (detail or aside) as a modal layer on the shared stack, a plain non-modal dialog in the grid, or
   * closed: the same node every way, so its content keeps its state. In place it opens with the `open`
   * attribute: `show()` moves focus into the dialog, which would take it from the page on mount (#1839).
   */
  function syncPane(el: HTMLDialogElement | undefined, as: 'layer' | 'inline' | 'closed', layer: Partial<LayerOptions>) {
    if (!el) return;
    if (as !== 'layer') {
      if (as === 'inline' && !el.open) el.setAttribute('open', '');
      else if (as === 'closed' && el.open) el.close();
      return;
    }
    if (el.open) el.close();
    // The node is the grid's own: it must stay where it is declared (one mount, no move to <body>).
    const handle = openLayer(el, { kind: 'modal', inPlace: true, initialFocus: 'container', history, ...layer });
    return () => handle.close();
  }

  // Narrow and a row selected: a modal layer. Wide: in place. Narrow with no row: closed.
  $effect(() => syncPane(pane, modal ? 'layer' : wide ? 'inline' : 'closed', { outside: false, onDismiss: close }));

  // After the detail's effect on purpose: both can open on mount (narrow, row selected, `asideOpen`), and the later layer is the top one.
  function closeAside() {
    asideOpen = false;
  }

  $effect(() => syncPane(asideEl, asideState === 'drawer' ? 'layer' : asideState, { onDismiss: closeAside }));

  function onSplitKey(e: KeyboardEvent) {
    const step = e.shiftKey ? 48 : 16;
    const current = dragWidth ?? (root?.querySelector<HTMLElement>('.ca-md__master')?.getBoundingClientRect().width ?? 0);
    if (e.key === 'ArrowLeft') dragWidth = Math.max(160, current - step);
    else if (e.key === 'ArrowRight') dragWidth = Math.min(width - 240, current + step);
    else return;
    e.preventDefault();
    settle();
  }

  function onSplitPointer(e: PointerEvent) {
    const handle = e.currentTarget as HTMLElement;
    handle.setPointerCapture(e.pointerId);
    const left = root?.getBoundingClientRect().left ?? 0;
    const move = (ev: PointerEvent) => {
      dragWidth = Math.min(Math.max(ev.clientX - left, 160), width - 240);
    };
    const up = () => {
      settle();
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  }
</script>

<div {...rest} bind:this={root} class="ca-md {className}">
 <div
  class="ca-md__grid ca-md--{breakpoint}"
  class:ca-md--resizable={resizable}
  data-aside={asideColumn ? 'column' : undefined}
  style="--ca-md-list:{dragWidth !== undefined ? `${dragWidth}px` : listWidth};--ca-md-aside:{asideWidth};--ca-md-detail-min:{detailMin}"
 >
  {#if aside}
    <!-- Zero-size and clipped: only its resolved width is read, to know when the aside fits beside the detail. -->
    <div class="ca-md__probe" aria-hidden="true"><div bind:this={probe}></div></div>
  {/if}
  <section class="ca-md__master" aria-label={masterLabel} use:scrollFocusable>{@render master()}</section>

  {#if resizable}
    <!-- A window splitter: focusable separator, arrow keys and pointer drag (wide only). -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      class="ca-md__split"
      role="separator"
      aria-orientation="vertical"
      aria-label={t().masterDetail.resize}
      aria-controls={splitId}
      tabindex="0"
      onkeydown={onSplitKey}
      onpointerdown={onSplitPointer}
    ></div>
  {/if}

  <!-- `dialog` is the only role an open <dialog> may take besides `alertdialog`; inline it is a non-modal one. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <dialog
    bind:this={pane}
    id={splitId}
    class="ca-md__detail"
    role="dialog"
    aria-modal={modal ? 'true' : 'false'}
    aria-label={detailTitle || undefined}
    data-state={modal ? 'modal' : 'inline'}
    use:keyboardAware
  >
    {#if modal}
      <!-- A div, as in Dialog: a <header> outside sectioning content is a banner landmark, one per open pane. -->
      <div class="ca-md__header">
        <IconButton variant="ghost" aria-label={t().masterDetail.back} onclick={close}>
          <ArrowLeft size={22} aria-hidden="true" />
        </IconButton>
        <span class="ca-md__title">{detailTitle}</span>
      </div>
    {/if}
    <div class="ca-md__body">
      {#if hasDetail}{@render detail()}{:else if empty}{@render empty()}{/if}
    </div>
  </dialog>

  {#if aside}
    <!-- Beside the detail when it fits, otherwise a drawer: the same node, so the aside keeps its state. -->
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <dialog
      bind:this={asideEl}
      id={asideId}
      class="ca-md__aside"
      role="dialog"
      aria-modal={asideState === 'drawer' ? 'true' : 'false'}
      aria-label={asideTitle || undefined}
      data-state={asideState}
    >
      {#if asideState === 'drawer'}
        <div class="ca-md__header">
          <span class="ca-md__title">{asideTitle}</span>
          <IconButton variant="ghost" aria-label={t().masterDetail.closeAside} onclick={closeAside}>
            <X size={20} aria-hidden="true" />
          </IconButton>
        </div>
      {/if}
      <div class="ca-md__body">{#if hasDetail}{@render aside()}{/if}</div>
    </dialog>
  {/if}
 </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The container is the outer node; the grid inside it answers its width. */
    .ca-md {
      container-type: inline-size;
      container-name: ca-md;
      height: 100%;
      min-height: 0;
    }

    /* One row as tall as the component: each column scrolls inside it instead of growing the page (#1812). */
    .ca-md__grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
      height: 100%;
      min-height: 0;
      position: relative;
    }

    .ca-md__master {
      min-width: 0;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior-y: contain;
    }

    .ca-md__split { display: none; }

    /*
     * The detail and the aside are <dialog>s so they can become a modal layer or a drawer without remounting.
     * Reset the UA box; `height: auto` drops its `fit-content`, so in the grid the pane stretches to the row (#1812).
     * Hidden until a state below shows it (narrow and not a layer: nothing to show beside the list).
     */
    .ca-md__detail,
    .ca-md__aside {
      position: static;
      inset: auto;
      margin: 0;
      padding: 0;
      border: 0;
      width: auto;
      height: auto;
      max-width: none;
      max-height: none;
      color: inherit;
      background: transparent;
      min-width: 0;
      min-height: 0;
      display: none;
    }

    .ca-md__aside[data-state='inline'] {
      display: flex;
      flex-direction: column;
      box-shadow: inset var(--ca-border-width) 0 0 var(--ca-outline-subtle);
    }

    .ca-md__aside[data-state='drawer'][open] {
      position: fixed;
      inset-block: 0;
      inset-inline: auto 0;
      width: min(var(--ca-md-aside), 100%);
      height: var(--ca-vh);
      display: flex;
      flex-direction: column;
      background: var(--ca-sheet-bg);
      box-shadow: var(--ca-sheet-shadow);
      padding-bottom: var(--ca-safe-bottom);
      padding-right: var(--ca-safe-right);
    }

    /* Focus lands on the layer itself when it opens: the ring belongs to what is inside. */
    .ca-md__detail[data-state='modal'][open],
    .ca-md__aside[data-state='drawer'][open] { outline: none; }

    .ca-md__aside[data-state='drawer']::backdrop { background: var(--ca-scrim-color); }

    .ca-md__probe {
      position: absolute;
      inline-size: 0;
      block-size: 0;
      overflow: hidden;
      visibility: hidden;
      pointer-events: none;
    }

    .ca-md__probe > div { inline-size: calc(var(--ca-md-list) + var(--ca-md-aside) + var(--ca-md-detail-min)); }

    .ca-md__body {
      flex: 1;
      min-height: 0;
      min-width: 0;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      overscroll-behavior-y: contain;
    }

    /* Narrow, row selected: the modal layer covers the viewport. */
    .ca-md__detail[data-state='modal'][open] {
      position: fixed;
      inset: 0;
      width: 100%;
      height: var(--ca-vh);
      display: flex;
      flex-direction: column;
      background: var(--ca-surface-base);
      padding-bottom: var(--ca-safe-bottom);
      padding-left: var(--ca-safe-left);
      padding-right: var(--ca-safe-right);
    }

    .ca-md__header {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-height: var(--ca-header-height);
      padding: var(--ca-safe-top) var(--ca-space-3) 0;
      box-shadow: inset 0 calc(-1 * var(--ca-border-width)) 0 var(--ca-outline-subtle);
    }

    .ca-md__title {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--ca-font-size-h6);
      font-weight: var(--ca-font-weight-semibold);
      color: var(--ca-text-primary);
    }

    /* Wide: two columns. The container query is the whole switch, so the first paint is right. */
    @container ca-md (min-width: 600px) {
      .ca-md--sm { grid-template-columns: var(--ca-md-list) minmax(0, 1fr); }
      .ca-md--sm .ca-md__detail:not([data-state='modal']) { display: flex; flex-direction: column; }
      .ca-md--sm.ca-md--resizable { grid-template-columns: var(--ca-md-list) 0 minmax(0, 1fr); }
      .ca-md--sm .ca-md__split { display: block; }
      .ca-md--sm[data-aside='column'] { grid-template-columns: var(--ca-md-list) minmax(var(--ca-md-detail-min), 1fr) var(--ca-md-aside); }
      .ca-md--sm[data-aside='column'].ca-md--resizable { grid-template-columns: var(--ca-md-list) 0 minmax(var(--ca-md-detail-min), 1fr) var(--ca-md-aside); }
    }

    @container ca-md (min-width: 840px) {
      .ca-md--expanded { grid-template-columns: var(--ca-md-list) minmax(0, 1fr); }
      .ca-md--expanded .ca-md__detail:not([data-state='modal']) { display: flex; flex-direction: column; }
      .ca-md--expanded.ca-md--resizable { grid-template-columns: var(--ca-md-list) 0 minmax(0, 1fr); }
      .ca-md--expanded .ca-md__split { display: block; }
      .ca-md--expanded[data-aside='column'] { grid-template-columns: var(--ca-md-list) minmax(var(--ca-md-detail-min), 1fr) var(--ca-md-aside); }
      .ca-md--expanded[data-aside='column'].ca-md--resizable { grid-template-columns: var(--ca-md-list) 0 minmax(var(--ca-md-detail-min), 1fr) var(--ca-md-aside); }
    }

    @container ca-md (min-width: 900px) {
      .ca-md--md { grid-template-columns: var(--ca-md-list) minmax(0, 1fr); }
      .ca-md--md .ca-md__detail:not([data-state='modal']) { display: flex; flex-direction: column; }
      .ca-md--md.ca-md--resizable { grid-template-columns: var(--ca-md-list) 0 minmax(0, 1fr); }
      .ca-md--md .ca-md__split { display: block; }
      .ca-md--md[data-aside='column'] { grid-template-columns: var(--ca-md-list) minmax(var(--ca-md-detail-min), 1fr) var(--ca-md-aside); }
      .ca-md--md[data-aside='column'].ca-md--resizable { grid-template-columns: var(--ca-md-list) 0 minmax(var(--ca-md-detail-min), 1fr) var(--ca-md-aside); }
    }

    @container ca-md (min-width: 1200px) {
      .ca-md--lg { grid-template-columns: var(--ca-md-list) minmax(0, 1fr); }
      .ca-md--lg .ca-md__detail:not([data-state='modal']) { display: flex; flex-direction: column; }
      .ca-md--lg.ca-md--resizable { grid-template-columns: var(--ca-md-list) 0 minmax(0, 1fr); }
      .ca-md--lg .ca-md__split { display: block; }
      .ca-md--lg[data-aside='column'] { grid-template-columns: var(--ca-md-list) minmax(var(--ca-md-detail-min), 1fr) var(--ca-md-aside); }
      .ca-md--lg[data-aside='column'].ca-md--resizable { grid-template-columns: var(--ca-md-list) 0 minmax(var(--ca-md-detail-min), 1fr) var(--ca-md-aside); }
    }

    .ca-md__split {
      position: relative;
      width: 0;
      cursor: col-resize;
      touch-action: none;
    }

    /* A 12px grab area centred on the 1px divider, so the hit area is generous but nothing shifts. */
    .ca-md__split::before {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline: -6px;
    }

    .ca-md__split::after {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      width: var(--ca-border-width);
      background: var(--ca-outline-subtle);
    }

    .ca-md__split:hover::after,
    .ca-md__split:focus-visible::after {
      width: calc(var(--ca-border-width-strong) * 1.5);
      inset-inline-start: -1px;
      background: var(--ca-focus-ring);
    }

    .ca-md__split:focus-visible { outline: none; }
}
</style>
