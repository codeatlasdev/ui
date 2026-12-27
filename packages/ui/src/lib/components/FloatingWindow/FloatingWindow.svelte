<script lang="ts">
  import '../layer-text.css';
  import { X } from '@lucide/svelte';
  import { innerWidth, innerHeight } from 'svelte/reactivity/window';
  import type { Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { floatingWindow } from '../../i18n/groups/floatingWindow.js';
  import { isTypingTarget } from '../../primitives/typing.js';
  import { chain } from '../../utils/chain.js';
  import { barInsets } from '../../stores/bar-insets.svelte.js';
  import { arrowRect, clampRect, defaultRect, type DockZone, type FloatingRect, zoneAt, zoneRect } from './rect.js';
  import { follow, resizeFrom } from './pointer.js';
  import { expand } from './expanded.js';
  import { asSheet, columnRect, dockColumn, isSheet, onControl, reserve, swipeDown } from './dock.js';
  import WindowControls from './WindowControls.svelte';
  import './floating-window.css';
  const t = useMessages(floatingWindow);

  /**
   * FloatingWindow: a non-modal window over the page. Drag it by its header (near an edge or a corner a preview
   * shows where it docks), resize it from its edges and corners, or move it with Alt+arrows and resize it with
   * Alt+Shift+arrows (16px). `mode` also has `expanded` (a modal view: top layer, focus trapped, Escape returns)
   * and `minimized` (the header alone; the content stays mounted). It is a complementary landmark, so render it
   * outside `<main>`. It always stays inside the viewport.
   *
   *   <FloatingWindow bind:open bind:rect title="Assistant" onrectchange={(r, final) => final && save(r)}>…</FloatingWindow>
   *
   * With `dock="push"` a side snap (or the header's dock button) makes a full height column that reserves page
   * space: `--ca-dock-left` / `--ca-dock-right` are set on the root, which pads the page. Fixed bars of your own
   * read the same variables. Where less than 480px would be left for the page, it floats. With `phone="sheet"`
   * a narrow screen (under 600px) shows a full screen modal sheet above the keyboard; Back and Escape close it.
   *
   * Other attributes reach the `<dialog>`.
   */
  interface Props extends Omit<HTMLDialogAttributes, 'children' | 'open' | 'title' | 'class' | 'role' | 'aria-label' | 'onclose'> {
    open?: boolean;
    /** Heading of the header and accessible name of the window. */
    title: string;
    /** Position and size in viewport px (bindable). Unset: the bottom-right corner. */
    rect?: FloatingRect;
    mode?: 'window' | 'expanded' | 'minimized';
    /** `push`: a side dock reserves page space instead of covering it. Default `snap`. */
    dock?: 'snap' | 'push';
    /** The side it is docked to with `dock="push"` (bindable). */
    docked?: 'left' | 'right' | null;
    /** `sheet`: on a narrow screen a full screen modal sheet. Default `window`. */
    phone?: 'window' | 'sheet';
    /** Smallest size a resize reaches, in px. Default 280 by 200. */
    minWidth?: number;
    minHeight?: number;
    /** Every change of `rect`; `final` once a gesture or a key press settles. */
    onrectchange?: (rect: FloatingRect, final: boolean) => void;
    onclose?: () => void;
    /** Controls in the header, before the window's own. */
    actions?: Snippet;
    children: Snippet;
    class?: string;
  }

  let {
    open = $bindable(true),
    title,
    rect = $bindable(),
    mode = $bindable('window'),
    dock: docking = 'snap',
    docked = $bindable(null),
    phone = 'window',
    minWidth = 280,
    minHeight = 200,
    onrectchange,
    onclose,
    actions,
    children,
    class: className = '',
    style,
    onkeydown,
    ...rest
  }: Props = $props();

  const uid = $props.id();
  let dialog = $state<HTMLDialogElement>();
  let dock = $state<DockZone | null>(null);
  // The geometry is the browser's: nothing is rendered on the server or in the hydrating pass.
  let mounted = $state(false);
  $effect(() => void (mounted = true));

  const screen = $derived({ width: innerWidth.current ?? 0, height: innerHeight.current ?? 0 });
  const min = $derived({ width: minWidth, height: minHeight });
  // Where it opens, it stays clear of a docked bar: a composer's send button, a bottom navigation (#2613).
  const floating = $derived(rect ? clampRect(rect, screen, min) : defaultRect({ width: screen.width, height: screen.height - barInsets.floatBottom }));
  const sheet = $derived(isSheet(phone, screen.width));
  const column = $derived(mode === 'window' && !sheet ? dockColumn(docking, docked, screen.width, floating.width) : null);
  const box = $derived(column ? columnRect(column, screen, floating.width) : floating);
  const windowed = $derived(mode === 'window' && !sheet);

  function change(next: FloatingRect, final: boolean) {
    rect = next;
    onrectchange?.(next, final);
  }

  // A viewport that shrank (or a saved rect from a larger one) moves the window back in.
  $effect(() => {
    if (!mounted || !open || !rect || !screen.width || column || sheet) return;
    if (box.x !== rect.x || box.y !== rect.y || box.width !== rect.width || box.height !== rect.height) change(box, true);
  });

  $effect(() => {
    if (!dialog) return;
    if (sheet) return asSheet(dialog, close);
    if (mode === 'expanded') return expand(dialog, () => (mode = 'window'));
    dialog.open = true;
  });

  $effect(() => (mounted && open && column ? reserve(column, box.width) : undefined));

  function drag(e: PointerEvent) {
    if (mode === 'expanded' || e.button > 0 || onControl(e)) return;
    if (sheet) return swipeDown(e, dialog, close);
    const from = box;
    const height = floating.height;
    docked = null;
    let next: FloatingRect | null = null;
    follow(
      e,
      (dx, dy, m) => {
        next = clampRect({ ...from, height, x: from.x + dx, y: from.y + dy }, screen, min);
        dock = windowed ? zoneAt(m.clientX, m.clientY, screen) : null;
        change(next, false);
      },
      (u) => {
        const zone = u.type === 'pointerup' ? dock : null;
        dock = null;
        if (next && docking === 'push' && (zone === 'e' || zone === 'w')) {
          docked = zone === 'e' ? 'right' : 'left';
          change(next, true);
        } else if (next) change(zone ? zoneRect(zone, screen) : next, true);
      }
    );
  }

  const maximize = (e: MouseEvent) => !sheet && !onControl(e) && (mode = mode === 'expanded' ? 'window' : 'expanded');
  const resize = (e: PointerEvent, edge: DockZone) => resizeFrom(e, edge, box, screen, min, change);

  function key(e: KeyboardEvent) {
    if (!e.altKey || e.ctrlKey || e.metaKey || sheet || column || mode === 'expanded' || isTypingTarget(e.target)) return;
    const next = arrowRect(e, box, windowed);
    if (!next) return;
    e.preventDefault();
    change(clampRect(next, screen, min), true);
  }

  function close() {
    open = false; // Then `onclose`.
    onclose?.();
  }
</script>

{#if mounted && open}
  {#if dock}
    {@const to = docking === 'push' && (dock === 'e' || dock === 'w') ? columnRect(dock === 'w' ? 'left' : 'right', screen, floating.width) : zoneRect(dock, screen)}
    <div class="ca-floating__preview" aria-hidden="true" style="--ca-floating-x:{to.x}px;--ca-floating-y:{to.y}px;--ca-floating-w:{to.width}px;--ca-floating-h:{to.height}px"></div>
  {/if}
  <!-- The landmark is the wrapper: a <dialog> may not take another role. It has no box, its child is fixed. -->
  <aside aria-labelledby="{uid}-title">
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <dialog
    {...rest}
    bind:this={dialog}
    class="ca-floating {className}"
    aria-labelledby="{uid}-title"
    aria-describedby={mode === 'expanded' || sheet ? undefined : `${uid}-keys`}
    data-mode={sheet ? 'sheet' : mode}
    data-docked={column}
    style="--ca-floating-x:{box.x}px;--ca-floating-y:{box.y}px;--ca-floating-w:{box.width}px;--ca-floating-h:{box.height}px;{style ?? ''}"
    onkeydown={chain(onkeydown, key)}
  >
    <!-- Pointer-only drag surface; the keyboard moves the window with Alt+arrows. -->
    <div role="presentation" class="ca-floating__header" onpointerdown={drag} ondblclick={(e) => maximize(e)}>
      {#if sheet}<span class="ca-floating__grab" aria-hidden="true"></span>{/if}
      <h2 id="{uid}-title" class="ca-floating__title">{title}</h2>
      <span id="{uid}-keys" class="ca-sr-only">{t().floatingWindow.keys}</span>
      {#if actions}{@render actions()}{/if}
      {#if !sheet}<WindowControls pushable={docking === 'push'} bind:mode bind:docked />{/if}
      <button type="button" class="ca-layer-close" aria-label={t().floatingWindow.close} onclick={close}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
    <div class="ca-floating__body">{@render children()}</div>
    {#if windowed}
      {#each ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const as edge (edge)}
        <div class="ca-x-floating-edge" data-edge={edge} aria-hidden="true" onpointerdown={(e) => resize(e, edge)}></div>
      {/each}
    {/if}
  </dialog>
  </aside>
{/if}
