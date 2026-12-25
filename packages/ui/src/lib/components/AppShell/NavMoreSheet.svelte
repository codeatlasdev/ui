<script lang="ts">
  // Opt-in: pass `moreSheet={NavMoreSheet}` to AppShellLayout to swap the built-in "More" dialog for a
  // full Sheet (swipe to dismiss, exit animation). Shells that do not import it keep Sheet out of their bundle.
  // With `groups` it is a list of link rows under group titles (a map of the app) instead of the grid.
  import { DEV } from 'esm-env';
  import type { Snippet } from 'svelte';
  import { ChevronRight, ExternalLink } from '@lucide/svelte';
  import './nav-more-sheet.css';
  import Sheet from '../Sheet/Sheet.svelte';
  import SearchField from '../SearchField/SearchField.svelte';
  import { common } from '../../i18n/groups/common.js';
  import { filterGroups, filterModules, SEARCH_FROM } from './more-search.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import NavModuleBadge from './NavModuleBadge.svelte';
  import { isUnmodifiedClick, routeLink } from '../../utils/route-link.js';
  import { capCount } from './count.js';
  import { findActiveHrefIndex, moduleName, startsGroup, warnToneLabel, type NavMoreGroup, type NavMoreRow, type NavMoreSheetProps } from './types.js';
  const t = useMessages(appShell);
  const words = useMessages(common);
  const uid = $props.id();

  let {
    open = $bindable(false),
    title,
    modules,
    rest,
    visibleCount,
    activeIndex,
    close,
    overflow,
    groups,
    activeHref,
    onNavigate,
    onPick,
    search,
  }: NavMoreSheetProps & {
    /** A box that filters by label, without accents. On by itself from 12 destinations. */
    search?: boolean | { placeholder?: string };
  } = $props();

  let query = $state('');
  $effect(() => {
    if (!open) query = '';
  });
  /** Escape empties the box first. Heard at the window: the layer stack listens on the document, after it. */
  function clear(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !query || !(e.target instanceof HTMLInputElement) || e.target.type !== 'search') return;
    e.preventDefault();
    query = '';
  }
  const name = (mod: NavMoreSheetProps['rest'][number]) => moduleName(mod, { unread: t().appShell.unread, fresh: t().appShell.new });
  // A bar of destinations: the entries are links (`href`), like the rows.
  const hrefOf = (mod: NavMoreSheetProps['rest'][number]) => (mod as { href?: string }).href;

  /** Every row of every group and section, in reading order. */
  let allRows = $derived((groups ?? []).flatMap((g) => [...g.rows, ...(g.sections ?? []).flatMap((s) => s.rows)]));
  let count = $derived(groups ? allRows.length : rest.length);
  let searchable = $derived(search ?? count >= SEARCH_FROM);
  let shownGroups = $derived(groups && filterGroups(groups, query));
  let shown = $derived(filterModules(rest, query));
  let empty = $derived(!!query && (shownGroups ?? shown).length === 0);
  /** The row that is current: the longest route among every row. */
  let activeRow = $derived(allRows[findActiveHrefIndex(allRows.map((r) => (r.external ? '' : r.href)), activeHref ?? '')]);
  /** A group that is one destination of the same name: its title stays the list's name, but shown it only repeats the row (#1819). */
  const titleRepeats = (g: NavMoreGroup) => !g.sections?.length && g.rows.length === 1 && g.rows[0].label === g.title;
  const hasBadge = (row: NavMoreRow) => row.badge !== undefined && row.badge !== 0 && row.badge !== '';
  const badgeName = (row: NavMoreRow) => row.badgeLabel ?? (typeof row.badge === 'number' ? t().appShell.unread(row.badge) : undefined);

  if (DEV) $effect(() => {
    for (const row of allRows) if (hasBadge(row)) warnToneLabel('NavMoreRow', row);
  });

  /**
   * An unmodified click on an internal row always closes the sheet, but is routed only when nothing has taken it yet: the
   * open sheet is in `<body>`, so SvelteKit's listener on `<html>` runs first. Any other click is the browser's.
   */
  function go(e: MouseEvent, row: NavMoreRow) {
    if (row.external || !isUnmodifiedClick(e)) return;
    routeLink(e, onNavigate, 'link');
    close();
  }
</script>

{#snippet body(mod: NavMoreSheetProps['rest'][number], i: number)}
  <span class="ca-bottom-nav__more-icon" data-tone={mod.tone}>
    <mod.icon size={22} stroke-width={i === activeIndex ? 2 : 1.5} />
    <NavModuleBadge module={mod} />
  </span>
  <span class="ca-bottom-nav__more-label">{mod.label}</span>
{/snippet}
{#snippet rowList(rows: NavMoreRow[], key: string)}
  <ul class="ca-nav-more__list" role="list">
    {#each rows as row, r}
      {@const descId = row.description ? `${uid}-${key}-${r}-d` : undefined}
      <li>
        <a
          class="ca-nav-more__row"
          data-tone={row.tone}
          href={row.href}
          target={row.external ? '_blank' : undefined}
          rel={row.external ? 'noopener noreferrer' : undefined}
          aria-current={row === activeRow ? 'page' : undefined}
          aria-describedby={descId}
          onclick={(e) => go(e, row)}
        >
          {#if row.icon}<span class="ca-nav-more__icon"><row.icon size={22} /></span>{/if}
          <span class="ca-nav-more__text">
            <span class="ca-nav-more__label">{row.label}{#if row.external}<span class="ca-sr-only"> ({t().appShell.newTab})</span>{/if}{#if hasBadge(row) && badgeName(row)}<span class="ca-sr-only">, {badgeName(row)}</span>{/if}</span>
            {#if row.description}<span id={descId} class="ca-nav-more__desc" aria-hidden="true">{row.description}</span>{/if}
          </span>
          {#if hasBadge(row)}
            <span class="ca-nav-more__badge" data-tone={row.badgeTone}>
              <span aria-hidden={badgeName(row) ? 'true' : undefined}>{capCount(row.badge!)}</span>
            </span>
          {/if}
          {#if row.external}<ExternalLink class="ca-nav-more__end" size={18} />{:else}<ChevronRight class="ca-nav-more__end ca-nav-more__chevron" size={18} />{/if}
        </a>
      </li>
    {/each}
  </ul>
{/snippet}

<svelte:window onkeydowncapture={clear} />

<Sheet bind:open {title}>
  {#if searchable}
    <!-- No autofocus: on a phone it would open the keyboard over the list. -->
    <div class="ca-nav-more__search">
      <SearchField bind:value={query} debounce={0} placeholder={typeof search === 'object' ? search.placeholder : undefined} />
    </div>
  {/if}
  {#if empty}<p class="ca-nav-more__empty" role="status">{words().common.noResults}</p>{/if}
  {#if shownGroups}
    <div class="ca-nav-more">
      {#each shownGroups as group, g}
        {@const headingId = group.title ? `${uid}-${g}` : undefined}
        <section class="ca-nav-more__group" aria-labelledby={headingId}>
          {#if group.title}<h3 id={headingId} class={['ca-nav-more__title', { 'ca-sr-only': titleRepeats(group) }]}>{group.title}</h3>{/if}
          {#if group.rows.length > 0}{@render rowList(group.rows, `${g}`)}{/if}
          {#each group.sections ?? [] as section, s}
            <div class="ca-nav-more__section">
              <h4 class="ca-nav-more__subtitle">{section.title}</h4>
              {@render rowList(section.rows, `${g}-${s}`)}
            </div>
          {/each}
        </section>
      {/each}
    </div>
  {:else}
    <ul class="ca-bottom-nav__more" role="list">
      {#each shown as mod, j}
        {@const i = modules.indexOf(mod)}
        {@const href = hrefOf(mod)}
        <li class={{ 'ca-bottom-nav__more-li--group-start': startsGroup(shown, j) }}>
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <svelte:element
            this={href === undefined ? 'button' : 'a'}
            class={['ca-bottom-nav__more-btn', { 'ca-bottom-nav__more-btn--active': i === activeIndex }]}
            type={href === undefined ? 'button' : undefined}
            {href}
            aria-label={name(mod)}
            title={mod.fullLabel && mod.fullLabel !== mod.label ? mod.fullLabel : undefined}
            aria-current={i === activeIndex ? 'page' : undefined}
            onclick={(e: MouseEvent) => onPick(i, e)}
          >{@render body(mod, i)}</svelte:element>
        </li>
      {/each}
    </ul>
  {/if}
  {#if overflow}
    <div class="ca-bottom-nav__more-extra">{@render overflow()}</div>
  {/if}
</Sheet>
