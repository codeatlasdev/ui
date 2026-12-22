<script lang="ts">
  import './page-shell.css';
  import './page-bar.css';
  import type { HTMLAttributes } from 'svelte/elements';
  import PageBack from './PageBack.svelte';
  import type { Snippet } from 'svelte';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import { asideColumn, asideTop, type PageAsideProps } from '../../utils/aside.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { pageShell } from '../../i18n/groups/pageShell.js';
  import { provideSectionHeadingLevel } from './heading-context.js';
  import { warnNoMain } from '../../utils/warn-no-main.js';
  import type { PageIconProps } from './page-icon.js';
  import IconSlot from '../IconSlot.svelte';
  import '../page-title.css';
  import { devWarn } from '../../utils/dev-warn.js';
  import Chip from '../Chip/Chip.svelte';
  import PageFilters from './PageFilters.svelte';
  import PageTitle from './PageTitle.svelte';
  import PageActions from './PageActions.svelte';
  import PageAside from './PageAside.svelte';
  import PageStatus from './PageStatus.svelte';
  import PageBar from './PageBar.svelte';
  import { ShellBar } from '../AppShell/shell-bar.svelte.js';
  const t = useMessages(pageShell);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children' | 'role' | 'aria-labelledby' | 'tabindex'>, PageAsideProps, PageIconProps {
    /** `false`: the page does not scroll itself (the window or an outer shell does): no nested scroller, no tab stop, and the bottom clears `--ca-shell-inset-bottom`. @default true */
    scroll?: boolean;
    title?: string;
    /**
     * A count after the title ("Deals, 128"). The number is part of the heading's accessible name (and
     * so of the region's), through its `aria-label` (it starts with the visible title); the visible badge is not announced twice.
     */
    count?: number | string;
    /** Anything else inline with the title, after the count (a status badge, a filter chip). */
    titleExtra?: Snippet;
    /**
     * Menu items (`DropdownMenuItem`, `DropdownMenuRadioGroup`…) behind a quiet chevron glued to the title: pick
     * the pipeline, board or section the page shows. The chevron is named by `titleMenuLabel`.
     */
    titleMenu?: Snippet;
    /** Accessible name of the `titleMenu` chevron. Default: "{title} options" (localized). */
    titleMenuLabel?: string;
    /** Display text role for the title: `--ca-display-tracking`, `--ca-display-leading` and the fluid `--ca-font-size-display-3`. */
    display?: boolean;
    description?: string;
    /** A short line under the title (a period, a count, a pipeline), on one line that ends in an ellipsis; visible in `compact` too. */
    subtitle?: string;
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
     * Filter controls, behind a Filters button on the header line that counts `activeFilters`: a popover, a bottom
     * sheet below 900px. A Done button closes it, and Clear filters joins it while one is active with `onclearfilters`.
     */
    filters?: Snippet;
    /** Clears every filter: the Clear filters button of the `filters` panel, shown while `activeFilters` has one. */
    onclearfilters?: () => void;
    /** The filters in force: one removable chip each, in a row under the header that exists only while one is set. */
    activeFilters?: { id: string; label: string; onremove: () => void }[];
    /** View controls (a segmented Board/List, display options) at the end of the header line. */
    view?: Snippet;
    actions?: Snippet;
    /**
     * What `actions` become on a phone inside `AppShellLayout`: icon buttons in the shell's bar, beside the title it shows
     * (#2419). Two things at most, an `IconButton` or a More menu. While the bar holds them `actions` is not drawn; with
     * no such bar (a desktop layout, no shell, a dialog) it is the other way round. `Screen` fills it by itself.
     */
    barActions?: Snippet;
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
    /**
     * Where the `aside` goes while there is no room beside the content: under it, or behind a header button, named by
     * `asideLabel`, that opens it in a `Sheet` (a live preview is no use at the end of a form, #2244). @default 'below'
     */
    asideStacked?: 'below' | 'sheet';
    class?: string;
    children?: Snippet;
  }

  let { scroll = true, title, icon, tone, count, titleExtra, titleMenu, titleMenuLabel, display = false, description, subtitle, status, statusSkeleton = 0, gap, maxWidth, contentMaxWidth, width = 'wide', layout, fit = false, density = 'comfortable', filters, onclearfilters, activeFilters = [], view, actions, barActions, backHref, backLabel, onback, header, aside, asideLabel, asideWidth, asideKind, stickyOffset, contentReady = true, asideStacked = 'below', class: className = '', children, style, ...rest }: Props = $props();
  const titleId = $props.id();
  const compact = $derived(density === 'compact');
  const asideName = $derived(asideLabel ?? t().pageShell.aside);
  let stacked = $state(false), asideOpen = $state(false);
  // The page <h1> is rendered above; titles inside the shell default to <h2>.
  provideSectionHeadingLevel();

  let root = $state<HTMLElement>();
  const bar = new ShellBar(() => (barActions || stacked ? root : undefined));
  const inBar = $derived(!!bar.current && !!barActions);
  $effect(() => warnNoMain(root, 'PageShell'));
  $effect(() => {
    if (!compact) return;
    if (description && description.length > 80)
      devWarn('page-shell-compact-description', `<PageShell density="compact"> description is over 80 characters: it is the title's tooltip, keep it to one short line.`);
  });

  // Only caller-supplied values become inline vars; the defaults live in the stylesheet as tokens.
  const rootStyle = $derived(
    [maxWidth ? `--ps-max:${maxWidth}` : '', contentMaxWidth ? `--ca-reading-width:${contentMaxWidth}` : '', gap !== undefined ? `--ps-gap:${gap}px` : '', style].filter(Boolean).join(';') || undefined,
  );

</script>

<!-- The shell is the page's scroll container, named by its title. Focusable in the server
     HTML too (keyboard scrolling before or without hydration); scrollFocusable drops the tab
     stop after hydration when nothing overflows (axe scrollable-region-focusable). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div {...rest}
  bind:this={root}
  class={['ca-page-shell', className, { 'ca-page-shell--flow': !scroll, 'ca-page-shell--fit': fit }]}
  style={rootStyle}
  data-layout={layout}
  data-density={compact ? 'compact' : undefined}
  role={scroll || title ? 'region' : undefined}
  aria-labelledby={title ? titleId : undefined}
  tabindex={scroll ? 0 : undefined}
  {@attach scrollFocusable()}
>
  {#if title || description || actions || backHref || icon || count !== undefined || status || statusSkeleton || filters || view || stacked}
    <div class="ca-page-shell__header">
      {#if backHref}<div class="ca-page-shell__leading"><PageBack href={backHref} label={backLabel} {onback} /></div>{/if}
      {#if icon}
        <span class="ca-page-shell__icon ca-sr-only--shell" data-tone={tone} aria-hidden="true"><IconSlot {icon} size={compact ? 16 : 22} stroke-width={1.75} /></span>
      {/if}
      <div class="ca-page-shell__meta">
        <PageTitle id={titleId} {title} {count} {titleExtra} {titleMenu} menuLabel={titleMenuLabel} {display} {subtitle} {description} {compact} />
        {#if status || statusSkeleton}<PageStatus {status} skeleton={statusSkeleton} />{/if}
      </div>
      {#if (actions && !inBar) || (stacked && !bar.current)}<PageActions actions={inBar ? undefined : actions} {compact} toBar={!!barActions && !bar.settled} asideLabel={stacked && !bar.current ? asideName : undefined} bind:asideOpen />{/if}
      {#if filters || view}
        <div class="ca-page-shell__tools">
          {#if filters}
            <PageFilters {filters} active={activeFilters.length} onclear={onclearfilters} />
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
  {#if bar.current}<PageBar bar={bar.current} actions={barActions} asideLabel={stacked ? asideName : undefined} bind:asideOpen />{/if}
  {#if header}<div class="ca-page-shell__top">{@render header()}</div>{/if}
  <div class="ca-page-shell__frame">
    <div class={['ca-page-shell__layout', { 'ca-page-shell__layout--reading': width === 'reading' || layout === 'form' || !!contentMaxWidth, 'ca-page-shell__layout--aside': !!aside }]} style:--ca-aside-width={asideColumn(asideKind, asideWidth)} style:--ca-aside-top={asideTop(stickyOffset)} data-aside-bounded={stickyOffset !== undefined ? '' : undefined} data-aside-wait={contentReady ? undefined : ''}>
      <div class="ca-page-shell__main ca-page-shell__body">
        {@render children?.()}
      </div>
      {#if aside}<PageAside {aside} label={asideName} named={!!asideLabel} sheet={asideStacked === 'sheet'} bind:stacked bind:open={asideOpen} />{/if}
    </div>
  </div>
</div>
