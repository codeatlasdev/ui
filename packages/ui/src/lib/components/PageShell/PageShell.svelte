<script lang="ts">
  import './page-shell.css';
  import type { HTMLAttributes } from 'svelte/elements';
  import PageBack from './PageBack.svelte';
  import { untrack, type Snippet } from 'svelte';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import { asideColumn, asideTop, type PageAsideProps } from '../../utils/aside.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { pageShell } from '../../i18n/groups/pageShell.js';
  import { provideSectionHeadingLevel } from './heading-context.js';
  import { warnNoMain } from '../../utils/warn-no-main.js';
  import type { IconSource } from '../../types.js';
  import IconSlot from '../IconSlot.svelte';
  import Badge from '../Badge/Badge.svelte';
  import { Ellipsis, ListFilter } from '@lucide/svelte';
  import '../page-title.css';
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
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children' | 'role' | 'aria-labelledby' | 'tabindex'>, PageAsideProps {
    /** `false`: the page does not scroll itself (the window or an outer shell does): no nested scroller, no tab stop, and the bottom clears `--ca-shell-inset-bottom`. @default true */
    scroll?: boolean;
    title?: string;
    /**
     * Icon in a decorative tile before the title. Size and tint: `--ca-page-icon-size` and
     * `--ca-page-icon-bg`.
     */
    icon?: IconSource;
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
     * The page's own header row (a one-line work-screen header, tabs, a toolbar), after the built-in
     * one: it spans the page, so the `aside` starts under it, beside the first row of content (#1831).
     */
    header?: Snippet;
    class?: string;
    children?: Snippet;
  }

  let { scroll = true, title, icon, count, titleExtra, display = false, description, status, statusSkeleton = 0, gap, maxWidth, contentMaxWidth, width = 'wide', layout, fit = false, density = 'comfortable', filters, activeFilters = [], view, actions, backHref, backLabel, onback, header, aside, asideLabel, asideWidth, asideKind, stickyOffset, contentReady = true, class: className = '', children, style, ...rest }: Props = $props();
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
    const sync = () => (collapses = overflowItems(row).some(isPrimary));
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
  {#if title || description || actions || backHref || icon || count !== undefined || status || statusSkeleton || filters || view}
    <div class="ca-page-shell__header">
      {#if backHref}<div class="ca-page-shell__leading"><PageBack href={backHref} label={backLabel} {onback} /></div>{/if}
      {#if icon}
        <span class="ca-page-shell__icon" aria-hidden="true"><IconSlot {icon} size={compact ? 16 : 22} stroke-width={1.75} /></span>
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
  {#if header}<div class="ca-page-shell__top">{@render header()}</div>{/if}
  <div class="ca-page-shell__frame">
    <div class="ca-page-shell__layout" class:ca-page-shell__layout--reading={width === 'reading' || layout === 'form' || !!contentMaxWidth} class:ca-page-shell__layout--aside={!!aside} style:--ca-aside-width={asideColumn(asideKind, asideWidth)} style:--ca-aside-top={asideTop(stickyOffset)} data-aside-bounded={stickyOffset !== undefined ? '' : undefined} data-aside-wait={contentReady ? undefined : ''}>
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
