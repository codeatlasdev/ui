<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import PageBack from './PageBack.svelte';
  import { untrack, type Snippet } from 'svelte';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import { asideColumn, type AsideKind } from '../../utils/aside.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { pageShell } from '../../i18n/groups/pageShell.js';
  import { provideSectionHeadingLevel } from './heading-context.js';
  import { warnNoMain } from '../../utils/warn-no-main.js';
  import type { IconComponent } from '../../types.js';
  import Badge from '../Badge/Badge.svelte';
  import { Ellipsis, ListFilter } from '@lucide/svelte';
  import { devWarn } from '../../utils/dev-warn.js';
  import Chip from '../Chip/Chip.svelte';
  import Popover from '../Popover/Popover.svelte';
  import Button from '../Button/Button.svelte';
  import { layoutOverflow, observeOverflow, overflowItems, type MovedItem } from '../../utils/overflow.js';
  import IconButton from '../Button/IconButton.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  const t = useMessages(pageShell);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children' | 'role' | 'aria-labelledby' | 'tabindex'> {
    /** `false`: the page does not scroll itself (the window or an outer shell does): no nested scroller, no tab stop, and the bottom clears `--ca-shell-inset-bottom`. @default true */
    scroll?: boolean;
    title?: string;
    /**
     * Icon in a decorative tile before the title. Size and tint: `--ca-page-icon-size` and
     * `--ca-page-icon-bg`.
     */
    icon?: IconComponent;
    /**
     * A count after the title ("Deals, 128"). The number is part of the heading's accessible name (and
     * so of the region's), through its `aria-label` (it starts with the visible title); the visible badge is not announced twice.
     */
    count?: number | string;
    /** Anything else inline with the title, after the count (a status badge, a filter chip). */
    titleExtra?: Snippet;
    /** Display text role for the title: `--ca-display-tracking`, `--ca-display-leading` and the fluid `--ca-font-size-display-3`. */
    display?: boolean;
    description?: string;
    /**
     * A row of status chips under the title and description (plan, health, overdue…). The row keeps
     * one chip's height (`--ca-page-status-h`) even while the snippet renders nothing, and never wraps:
     * it scrolls sideways on a narrow column. Data that arrives late fills it without moving the page (#1068).
     */
    status?: Snippet;
    /** While loading: this many skeleton chips in the status row instead of `status`. */
    statusSkeleton?: number;
    gap?: number;
    /**
     * Caps the whole column, title included, and centres it: pages with different values put their
     * titles at different x. To keep every title on the shell's axis, cap the body with
     * `contentMaxWidth` instead.
     */
    maxWidth?: string;
    /** Caps the body only (any CSS length), at the start of the column under the title (#1337). */
    contentMaxWidth?: string;
    /**
     * Caps the content column. `reading` is ~46rem (forms, settings: readable line length, inputs
     * that do not stretch edge to edge), at the start of the column under the title; `wide` (default)
     * uses the full shell width. With an `aside` the cap applies to the content column and the aside
     * sits next to it.
     */
    width?: 'reading' | 'wide';
    /**
     * Page width by layout recipe (#1080), instead of a size. `record`, `dashboard` and `settings`:
     * centred, capped at `--ca-page-max-record` (90rem). `form`: the same page, with the content column
     * at `--ca-page-max-form` (56rem) under the title and room for an `aside` preview. `table`: capped
     * at `--ca-page-max-table` (120rem) and anchored to the start. `fluid` (board, inbox, master-detail):
     * no cap. Unset: `--ca-page-max`. `maxWidth` and `contentMaxWidth` still win.
     */
    layout?: 'record' | 'dashboard' | 'settings' | 'form' | 'table' | 'fluid';
    /**
     * A composed screen (#1347: home, wizard step, consent): the body fills the visible height, so a child
     * with `flex: 1` takes what is left and the screen fits without scrolling. Content that does not fit
     * grows and scrolls, never clipped. With `scroll={false}` the floor is `--ca-screen-h`.
     */
    fit?: boolean;
    /**
     * `compact` (#1044): one header line of at most 48px. The icon is 16px inline (no tile), the title is
     * smaller, the count is plain secondary text, and `description` becomes the title's tooltip and
     * accessible description instead of a visible line. Keep one filled action. @default 'comfortable'
     */
    density?: 'comfortable' | 'compact';
    /**
     * Filter controls, shown in a popover behind a Filters button on the header line. The button counts
     * `activeFilters`.
     */
    filters?: Snippet;
    /** The filters in force: one removable chip each, in a row under the header that exists only while one is set. */
    activeFilters?: { id: string; label: string; onremove: () => void }[];
    /** View controls (a segmented Board/List, display options) at the end of the header line. */
    view?: Snippet;
    actions?: Snippet;
    /** Renders the standard back link before the title. */
    backHref?: string;
    /** Accessible name of the back link. Default: 'Back' (localized). */
    backLabel?: string;
    /** Runs when the back link is clicked, before it navigates. Call `e.preventDefault()` to take over. */
    onback?: (e: MouseEvent) => void;
    /**
     * Companion column (in-page index, summary, help, preview). Next to the content (sticky) when
     * the shell is wide enough, after the content below that. Rendered as `<aside>`.
     */
    aside?: Snippet;
    /** Accessible name of the `<aside>` landmark. Defaults to "Page sidebar" (localized). */
    asideLabel?: string;
    /** Width of the aside column (any CSS length). Default `17rem` (`--ca-aside-width`). */
    asideWidth?: string;
    /**
     * What the aside holds, which sets its width (#1055): `preview` (a live preview: 2/5 of the split,
     * 26-44rem), `properties` (20rem), `help` (18rem). `asideWidth` wins.
     */
    asideKind?: AsideKind;
    /**
     * Sticks the aside this far from the top (any CSS length; `0` inside the page's own scroller) and
     * bounds it to the screen: an aside taller than that scrolls inside.
     */
    stickyOffset?: string;
    class?: string;
    children?: Snippet;
  }

  let { scroll = true, title, icon: Icon, count, titleExtra, display = false, description, status, statusSkeleton = 0, gap, maxWidth, contentMaxWidth, width = 'wide', layout, fit = false, density = 'comfortable', filters, activeFilters = [], view, actions, backHref, backLabel, onback, aside, asideLabel, asideWidth, asideKind, stickyOffset, class: className = '', children, style, ...rest }: Props = $props();
  const titleId = $props.id();
  const compact = $derived(density === 'compact');
  let filtersOpen = $state(false);
  // The page <h1> is rendered above; titles inside the shell default to <h2>.
  provideSectionHeadingLevel();

  let root = $state<HTMLElement>();
  $effect(() => warnNoMain(root, 'PageShell'));
  $effect(() => {
    if (!compact) return;
    if (description && description.length > 80)
      devWarn('page-shell-compact-description', `<PageShell density="compact"> description is over 80 characters: it is the title's tooltip, keep it to one short line.`);
    if (actionsEl && actionsEl.querySelectorAll('.ca-btn--filled').length > 1)
      devWarn('page-shell-compact-filled', '<PageShell density="compact"> has more than one filled action: keep one filled action per header, the others ghost or in the More menu.');
  });

  // Only caller-supplied values become inline vars; the defaults live in the stylesheet as tokens.
  const rootStyle = $derived(
    [maxWidth ? `--ps-max:${maxWidth}` : '', contentMaxWidth ? `--ca-reading-width:${contentMaxWidth}` : '', gap !== undefined ? `--ps-gap:${gap}px` : '', style].filter(Boolean).join(';') || undefined,
  );

  // Actions: a `data-priority="primary"` child never leaves the row; the others move into a More menu
  // when the row is too narrow (same mechanics as `Toolbar overflow="menu"`). With no primary
  // action nothing is prioritised: nothing collapses and the actions wrap onto more lines.
  let actionsEl = $state<HTMLElement | null>(null);
  let collapses = $state(false);
  let moved = $state.raw<MovedItem[]>([]);

  const isPrimary = (el: HTMLElement) => el.dataset.priority === 'primary' || el.querySelector('[data-priority="primary"]') !== null;

  // Whether the actions hold a primary one is read from the DOM, since the snippet is opaque.
  $effect(() => {
    const row = actionsEl;
    if (!row) return;
    const sync = () => {
      collapses = overflowItems(row).some(isPrimary);
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-priority'] });
    return () => mo.disconnect();
  });

  $effect(() => {
    const row = actionsEl;
    if (!collapses || !row) {
      moved = [];
      return;
    }
    const layout = () => {
      const next = layoutOverflow(row, {
        trigger: row.querySelector<HTMLElement>(':scope > .ca-page-shell__more'),
        previous: untrack(() => moved),
      });
      if (next) moved = next;
    };
    layout();
    // The row is content-sized, so it does not resize when the header gains room: watch the header too.
    const stopRow = observeOverflow(row, () => overflowItems(row), layout);
    const header = row.parentElement;
    const ro = new ResizeObserver(layout);
    if (header) ro.observe(header);
    return () => {
      stopRow();
      ro.disconnect();
    };
  });
</script>

<!-- The shell is the page's scroll container, named by its title. Focusable in the server
     HTML too (keyboard scrolling before or without hydration); scrollFocusable drops the tab
     stop after hydration when nothing overflows (axe scrollable-region-focusable). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div {...rest}
  bind:this={root}
  class="ca-page-shell {className}"
  style={rootStyle}
  data-layout={layout}
  data-density={compact ? 'compact' : undefined}
  role={scroll || title ? 'region' : undefined}
  aria-labelledby={title ? titleId : undefined}
  tabindex={scroll ? 0 : undefined}
  class:ca-page-shell--flow={!scroll}
  class:ca-page-shell--fit={fit}
  use:scrollFocusable
>
  {#if title || description || actions || backHref || Icon || count !== undefined || status || statusSkeleton || filters || view}
    <div class="ca-page-shell__header">
      {#if backHref}<div class="ca-page-shell__leading"><PageBack href={backHref} label={backLabel} {onback} /></div>{/if}
      {#if Icon}
        <span class="ca-page-shell__icon" aria-hidden="true"><Icon size={compact ? 16 : 22} stroke-width={1.75} /></span>
      {/if}
      <div class="ca-page-shell__meta">
        {#if title}
          <div class="ca-page-shell__heading">
            <h1 class="ca-page-shell__title ca-sr-only--shell" class:ca-page-shell__title--display={display} id={titleId} aria-label={count !== undefined ? `${title}, ${count}` : undefined} title={compact ? description : undefined} aria-describedby={compact && description ? `${titleId}-d` : undefined}>{title}</h1>
            {#if count !== undefined}
              <span class="ca-page-shell__count" aria-hidden="true">{#if compact}{count}{:else}<Badge tone="brand" subtle>{count}</Badge>{/if}</span>
            {/if}
            {#if titleExtra}
              <span class="ca-page-shell__extra">{@render titleExtra()}</span>
            {/if}
          </div>
        {/if}
        {#if description}
          <p class="ca-page-shell__description" class:ca-sr-only={compact} id={compact ? `${titleId}-d` : undefined}>{description}</p>
        {/if}
        {#if status || statusSkeleton}
          <div class="ca-page-shell__status" role="group" aria-label={t().pageShell.status} use:scrollFocusable>
            {#if statusSkeleton > 0}
              {#each { length: statusSkeleton } as _, i (i)}<Badge tone="neutral" size="md" skeleton>{'\u2007'.repeat(10)}</Badge>{/each}
            {:else}
              {@render status?.()}
            {/if}
          </div>
        {/if}
      </div>
      {#if actions}
        <div bind:this={actionsEl} class="ca-page-shell__actions" data-collapse={collapses ? '' : undefined}>
          {@render actions()}
          {#if collapses}
            <span class="ca-page-shell__more">
              <DropdownMenu align="end">
                {#snippet triggerChild(props)}
                  <IconButton {...props} variant="ghost" size="sm" aria-label={t().pageShell.more}>
                    <Ellipsis size={16} />
                  </IconButton>
                {/snippet}
                {#each moved as item (item.el)}
                  <DropdownMenuItem disabled={item.disabled} onclick={item.activate}>{item.label}</DropdownMenuItem>
                {/each}
              </DropdownMenu>
            </span>
          {/if}
        </div>
      {/if}
      {#if filters || view}
        <div class="ca-page-shell__tools">
          {#if filters}
            <Popover bind:open={filtersOpen} align="end">
              {#snippet triggerChild(props)}
                <Button {...props} variant="ghost" size="sm">
                  {#snippet leading()}<ListFilter size={16} />{/snippet}
                  {t().pageShell.filters}{#if activeFilters.length}<span class="ca-page-shell__filter-count"><span class="ca-sr-only">{', '}</span>{activeFilters.length}<span class="ca-sr-only">{` ${t().pageShell.active(activeFilters.length)}`}</span></span>{/if}
                </Button>
              {/snippet}
              {@render filters()}
            </Popover>
          {/if}
          {#if view}{@render view()}{/if}
        </div>
      {/if}
    </div>
    {#if activeFilters.length}
      <div class="ca-page-shell__filters" role="group" aria-label={t().pageShell.activeFilters}>
        {#each activeFilters as f (f.id)}<Chip size="sm" label={f.label} deletable ondelete={f.onremove} />{/each}
      </div>
    {/if}
  {/if}
  <div class="ca-page-shell__frame">
    <div class="ca-page-shell__layout" class:ca-page-shell__layout--reading={width === 'reading' || layout === 'form' || !!contentMaxWidth} class:ca-page-shell__layout--aside={!!aside} style:--ca-aside-width={asideColumn(asideKind, asideWidth)} style:--ca-aside-top={stickyOffset} data-aside-bounded={stickyOffset !== undefined ? '' : undefined}>
      <div class="ca-page-shell__main ca-page-shell__body">
        {@render children?.()}
      </div>
      {#if aside}
        <aside class="ca-page-shell__aside" aria-label={asideLabel ?? t().pageShell.aside} use:scrollFocusable>
          {@render aside()}
        </aside>
      {/if}
    </div>
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-page-shell {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      max-width: var(--ps-max, var(--ca-page-max, calc(var(--ca-space-unit) * 320)));
      width: 100%;
      margin: 0 auto;
      padding: var(--ca-page-pt) var(--ca-page-px) var(--ca-space-12);
      box-sizing: border-box;
    }

    /* Layout recipes (#1080): the page width follows what the page is, not a size. */
    .ca-page-shell:is([data-layout='record'], [data-layout='dashboard'], [data-layout='settings'], [data-layout='form']) {
      max-width: var(--ps-max, var(--ca-page-max-record, 90rem));
    }
    .ca-page-shell[data-layout='form'] { --ca-reading-width: var(--ca-page-max-form, 56rem); }
    .ca-page-shell[data-layout='table'] {
      max-width: var(--ps-max, var(--ca-page-max-table, 120rem));
      margin-inline: 0 auto;
    }
    .ca-page-shell[data-layout='fluid'] { max-width: var(--ps-max, none); }

    /* The usable height of a screen: the small viewport minus the shell's bars and safe areas (#1347). */
    .ca-page-shell { --ca-screen-h: calc(var(--ca-vh-min) - var(--ca-shell-inset-top, 0px) - var(--ca-shell-inset-bottom, 0px)); }

    /* fit: a composed screen. The column fills the scroller (or a screen, in flow), the body stretches to it;
       a child with flex: 1 takes the rest. min-block-size only: taller content grows and scrolls. */
    .ca-page-shell--fit { display: flex; flex-direction: column; }
    .ca-page-shell--fit.ca-page-shell--flow { min-block-size: var(--ca-screen-h); }
    .ca-page-shell--fit > .ca-page-shell__frame { flex: 1 0 auto; display: flex; flex-direction: column; }
    .ca-page-shell--fit .ca-page-shell__layout { flex: 1 0 auto; align-items: stretch; }

    /* scroll={false}: the window (or an outer shell) scrolls; clear what the shell pins at the bottom (#935). */
    .ca-page-shell--flow {
      flex: none;
      overflow: visible;
      padding-bottom: calc(var(--ca-space-12) + var(--ca-shell-inset-bottom, 0px));
    }

    .ca-page-shell__header {
      display: flex;
      flex-direction: row;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--ca-space-4);
      margin-bottom: var(--ps-gap, var(--ca-space-7));
    }

    .ca-page-shell__leading { flex-shrink: 0; }

    /* Row layout (900px and up): the title column never gets narrower than 12rem; the actions give way. */
    .ca-page-shell__meta { flex: 1; min-width: min(12rem, 100%); }

    /* Decorative tile before the title; centred on the first line of text, not on the description. */
    .ca-page-shell__icon {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-page-icon-size, var(--ca-space-10));
      height: var(--ca-page-icon-size, var(--ca-space-10));
      border-radius: var(--ca-radius-md);
      color: var(--ca-brand-text);
      background: var(--ca-page-icon-bg, color-mix(in oklab, var(--ca-brand-main) 14%, transparent));
      line-height: 0;
    }

    /* Title, count and extras on one line; they wrap under each other on a very narrow column. */
    .ca-page-shell__heading {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: var(--ca-space-2);
      row-gap: var(--ca-space-1);
      margin: 0 0 var(--ca-space-0-5);
    }
    .ca-page-shell__heading > .ca-page-shell__title { margin: 0; }
    .ca-page-shell__count,
    .ca-page-shell__extra { display: inline-flex; align-items: center; flex-shrink: 0; }

    .ca-page-shell__title {
      font-family: var(--ca-font-display);
      font-size: var(--ca-shell-title-size, var(--ca-font-size-h5));
      font-weight: var(--ca-font-weight-heading);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      color: var(--ca-text-primary);
      margin: 0 0 var(--ca-space-0-5);
      line-height: var(--ca-line-height-tight);
    }

    .ca-page-shell__title--display {
      font-size: var(--ca-font-size-display-3);
      letter-spacing: var(--ca-display-tracking);
      line-height: var(--ca-display-leading);
    }

    .ca-page-shell__description {
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
      margin: 0;
      line-height: var(--ca-line-height-relaxed);
    }

    /* Compact (#1044): one line of at most 48px; no tile, no visible description, count as text. */
    .ca-page-shell[data-density='compact'] { --ps-gap: var(--ca-space-3); }
    [data-density='compact'] > .ca-page-shell__header {
      align-items: center;
      min-block-size: var(--ca-space-10);
      margin-bottom: var(--ca-space-3);
    }
    [data-density='compact'] .ca-page-shell__icon {
      width: auto;
      height: auto;
      background: none;
      color: var(--ca-text-secondary);
    }
    [data-density='compact'] .ca-page-shell__heading { margin: 0; flex-wrap: nowrap; min-width: 0; }
    [data-density='compact'] .ca-page-shell__title {
      font-size: var(--ca-font-size-h6);
      font-weight: var(--ca-font-weight-medium);
      margin: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }
    [data-density='compact'] .ca-page-shell__count {
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
    }
    [data-density='compact'] .ca-page-shell__meta { display: flex; align-items: center; gap: var(--ca-space-2); min-width: 0; }
    [data-density='compact'] .ca-page-shell__status { margin-top: 0; }

    .ca-page-shell__tools { display: flex; align-items: center; gap: var(--ca-space-2); flex-shrink: 0; }
    .ca-page-shell__filter-count {
      margin-inline-start: var(--ca-space-1);
      color: var(--ca-brand-text);
      font-variant-numeric: tabular-nums;
    }
    /* Only while a filter is set: one line of removable chips; scrolls sideways rather than wrapping. */
    .ca-page-shell__filters {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-block-size: var(--ca-space-8);
      margin: calc(var(--ca-space-1) - var(--ps-gap, var(--ca-space-7))) 0 var(--ps-gap, var(--ca-space-7));
      overflow-x: auto;
      scrollbar-width: none;
    }

    /* Status chips: one line, its height kept before the data arrives (#1068). */
    .ca-page-shell__status {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-block-size: var(--ca-page-status-h, var(--ca-space-6));
      margin-top: var(--ca-space-2);
      overflow-x: auto;
      scrollbar-width: none;
      contain: layout;
    }
    .ca-page-shell__status > :global(*) { flex: none; }

    /* The actions never take a width that squeezes the title: they shrink and wrap onto more lines,
       right-aligned, and the title column keeps at least 12rem. */
    .ca-page-shell__actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      align-items: center;
      gap: var(--ca-space-2);
      flex: 0 1 auto;
      min-width: 0;
    }
    /* `data-priority="primary"` in the actions: one line; what does not fit is hidden here and listed in More. */
    .ca-page-shell__actions[data-collapse] {
      flex-wrap: nowrap;
    }
    .ca-page-shell__actions[data-collapse] > :global(*) {
      flex: none;
    }
    .ca-page-shell__actions[data-collapse] > :global([data-overflowed]) {
      display: none;
    }
    .ca-page-shell__more {
      display: none;
      flex: none;
    }
    .ca-page-shell__more:global([data-shown]),
    .ca-page-shell__more:global([data-measuring]) {
      display: inline-flex;
    }

    .ca-page-shell__body {
      display: flex;
      flex-direction: column;
      gap: var(--ps-gap, var(--ca-space-7));
      width: 100%;
    }

    /* The frame is the container: the aside moves beside the content when the SHELL is wide
       (it shares the viewport with the rail and panel), not when the viewport is. */
    .ca-page-shell__frame { container-type: inline-size; }

    .ca-page-shell__layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--ps-gap, var(--ca-space-7));
      align-items: start;
    }

    /* Start-aligned: the capped body sits under the title, one left edge for the page (#1337). */
    .ca-page-shell__layout--reading { grid-template-columns: minmax(0, var(--ca-reading-width, 46rem)); justify-content: start; }

    .ca-page-shell__aside {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-4);
    }

    @container (min-width: 60rem) {
      .ca-page-shell__layout--aside {
        grid-template-columns: minmax(0, 1fr) var(--ca-aside-width, 17rem);
      }
      .ca-page-shell__layout--aside.ca-page-shell__layout--reading {
        grid-template-columns: minmax(0, var(--ca-reading-width, 46rem)) var(--ca-aside-width, 17rem);
      }
      .ca-page-shell__aside {
        position: sticky;
        top: 0;
      }
      /* stickyOffset (#1055): under a fixed bar, bounded to the screen; a taller aside scrolls inside. */
      [data-aside-bounded] > .ca-page-shell__aside {
        top: var(--ca-aside-top);
        max-block-size: calc(var(--ca-vh) - var(--ca-aside-top) - var(--ca-shell-inset-top, 0px) - var(--ca-shell-inset-bottom, 0px));
        overflow-y: auto;
        overscroll-behavior: contain;
      }
    }

    @media (max-width: 599.98px) {
      .ca-page-shell {
        padding: var(--ca-space-5) var(--ca-page-px-sm) var(--ca-space-10);
      }
    }

    /* Mobile: description leads, actions wrap below it. Labeled buttons share the row
       full-width (big tap targets); everything else (icon controls, StatusChip, Chip,
       Badge, text) keeps its natural size and stays at the end, so a lone
       ThemeToggle/IconButton/StatusChip never stretches or centres. */
    @media (max-width: 899.98px) {
      .ca-page-shell__header {
        flex-direction: column;
        align-items: stretch;
        gap: var(--ca-space-3);
      }
      /* Compact stays one line on a phone: the title shrinks, the actions keep their size. */
      [data-density='compact'] > .ca-page-shell__header {
        flex-direction: row;
        align-items: center;
        gap: var(--ca-space-2);
      }
      [data-density='compact'] .ca-page-shell__actions { width: auto; flex-wrap: nowrap; }
      [data-density='compact'] .ca-page-shell__actions > :global(.ca-btn) { flex: none; }
      .ca-page-shell__actions {
        flex-shrink: 1;
        flex-wrap: wrap;
        justify-content: flex-end;
        width: 100%;
      }
      /* A quiet (ghost) action is link-like: it keeps its size at the end instead of spanning the screen. */
      .ca-page-shell__actions > :global(.ca-btn:not(.ca-btn--ghost)) {
        flex: 1 1 auto;
      }
      /* .ca-rail-btn is width:100% by default (rail slot); here it is an icon control. */
      .ca-page-shell__actions > :global(.ca-rail-btn) {
        width: auto;
      }
    }
}
</style>
