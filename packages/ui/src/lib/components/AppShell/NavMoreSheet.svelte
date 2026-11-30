<script lang="ts">
  // Opt-in: pass `moreSheet={NavMoreSheet}` to AppShellLayout to swap the built-in "More" dialog for a
  // full Sheet (swipe to dismiss, exit animation). Shells that do not import it keep Sheet out of their bundle.
  // With `groups` it is a list of link rows under group titles (a map of the app) instead of the grid.
  import { DEV } from 'esm-env';
  import type { Snippet } from 'svelte';
  import { ChevronRight, ExternalLink } from '@lucide/svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import NavModuleBadge from './NavModuleBadge.svelte';
  import type { NavMoreGroup, NavMoreRow, NavMoreSheetProps } from './types.js';
  import { MODULE_BADGE_MAX, findActiveHrefIndex, isPlainClick, moduleName, startsGroup, warnToneLabel } from './types.js';
  const t = useMessages(appShell);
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
  }: NavMoreSheetProps = $props();
  const name = (mod: NavMoreSheetProps['rest'][number]) => moduleName(mod, { unread: t().appShell.unread, fresh: t().appShell.new });
  // A bar of destinations: the entries are links (`href`), like the rows.
  const hrefOf = (mod: NavMoreSheetProps['rest'][number]) => (mod as { href?: string }).href;

  // The row that is current: the longest route among every row of every group.
  let activeRow = $derived.by(() => {
    const rows = (groups ?? []).flatMap((g) => g.rows);
    const at = findActiveHrefIndex(rows.map((r) => (r.external ? '' : r.href)), activeHref ?? '');
    return at < 0 ? undefined : rows[at];
  });
  const badgeText = (b: number | string) => (typeof b === 'number' && b > MODULE_BADGE_MAX ? `${MODULE_BADGE_MAX}+` : String(b));
  const hasBadge = (row: NavMoreRow) => row.badge !== undefined && row.badge !== 0 && row.badge !== '';
  const badgeName = (row: NavMoreRow) => row.badgeLabel ?? (typeof row.badge === 'number' ? t().appShell.unread(row.badge) : undefined);

  if (DEV) $effect(() => {
    for (const row of (groups ?? []).flatMap((g) => g.rows)) if (hasBadge(row)) warnToneLabel('NavMoreRow', row);
  });

  /** A plain click on an internal row goes to the app's router and closes the sheet; a new-tab or modified click is the browser's. */
  function go(e: MouseEvent, row: NavMoreRow) {
    if (row.external) return;
    if (!isPlainClick(e)) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(row.href);
    }
    close();
  }
</script>

{#snippet body(mod: NavMoreSheetProps['rest'][number], i: number)}
  <span class="ca-bottom-nav__more-icon">
    <mod.icon size={22} stroke-width={i === activeIndex ? 2 : 1.5} />
    <NavModuleBadge module={mod} />
  </span>
  <span class="ca-bottom-nav__more-label">{mod.label}</span>
{/snippet}

<Sheet bind:open {title}>
  {#if groups}
    <div class="ca-nav-more">
      {#each groups as group, g}
        {@const headingId = group.title ? `${uid}-${g}` : undefined}
        <section class="ca-nav-more__group" aria-labelledby={headingId}>
          {#if group.title}<h3 id={headingId} class="ca-nav-more__title">{group.title}</h3>{/if}
          <ul class="ca-nav-more__list" role="list">
            {#each group.rows as row}
              <li>
                <a
                  class="ca-nav-more__row"
                  data-tone={row.tone}
                  href={row.href}
                  target={row.external ? '_blank' : undefined}
                  rel={row.external ? 'noopener noreferrer' : undefined}
                  aria-current={row === activeRow ? 'page' : undefined}
                  onclick={(e) => go(e, row)}
                >
                  {#if row.icon}<span class="ca-nav-more__icon"><row.icon size={22} /></span>{/if}
                  <span class="ca-nav-more__label">{row.label}{#if row.external}<span class="ca-sr-only"> ({t().appShell.newTab})</span>{/if}{#if hasBadge(row) && badgeName(row)}<span class="ca-sr-only">, {badgeName(row)}</span>{/if}</span>
                  {#if hasBadge(row)}
                    <span class="ca-nav-more__badge" data-tone={row.badgeTone}>
                      <span aria-hidden={badgeName(row) ? 'true' : undefined}>{badgeText(row.badge!)}</span>
                    </span>
                  {/if}
                  {#if row.external}<ExternalLink class="ca-nav-more__end" size={18} />{:else}<ChevronRight class="ca-nav-more__end ca-nav-more__chevron" size={18} />{/if}
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  {:else}
    <ul class="ca-bottom-nav__more" role="list">
      {#each rest as mod, j}
        {@const i = modules.indexOf(mod)}
        {@const href = hrefOf(mod)}
        <li class:ca-bottom-nav__more-li--group-start={startsGroup(rest, j)}>
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <svelte:element
            this={href === undefined ? 'button' : 'a'}
            class="ca-bottom-nav__more-btn"
            class:ca-bottom-nav__more-btn--active={i === activeIndex}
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

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* "More" sheet: modules that did not fit on the bar, in a 3-column grid. */
    .ca-bottom-nav__more {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--ca-space-2);
    }

    /* A group of the "More" list starts on its own row, under a hairline. */
    .ca-bottom-nav__more-li--group-start {
      grid-column-start: 1;
      padding-top: var(--ca-space-2);
      box-shadow: inset 0 var(--ca-border-width) 0 var(--ca-outline-subtle);
    }

    .ca-bottom-nav__more-btn {
      width: 100%;
      min-height: var(--ca-touch-target);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--ca-space-1);
      padding: var(--ca-space-3) var(--ca-space-1);
      border: none;
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: var(--ca-text-secondary);
      cursor: pointer;
    }

    .ca-bottom-nav__more-btn--active {
      background: color-mix(in oklab, var(--ca-brand-main) 14%, transparent);
      color: var(--ca-brand-text);
    }

    .ca-bottom-nav__more-btn:focus-visible {
      outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
      outline-offset: calc(var(--ca-border-width-focus) * -1);
    }

    .ca-bottom-nav__more-label {
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-medium);
    }

    .ca-bottom-nav__more-extra {
      margin-top: var(--ca-space-4);
    }

    .ca-bottom-nav__more-icon {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .ca-bottom-nav__more-btn { text-decoration: none; box-sizing: border-box; }

    /* Grouped list variant (`groups`): rows of 56px under a title, a badge and a chevron at the end. */
    .ca-nav-more {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-4);
    }
    .ca-nav-more__title {
      margin: 0;
      padding: 0 var(--ca-space-3) var(--ca-space-1);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      color: var(--ca-text-hint);
      text-transform: uppercase;
      letter-spacing: var(--ca-overline-tracking);
    }
    .ca-nav-more__list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .ca-nav-more__row {
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
      box-sizing: border-box;
      min-height: calc(var(--ca-touch-target) + var(--ca-space-3));
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      padding: 0 var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      color: var(--ca-text-primary);
      text-decoration: none;
      -webkit-tap-highlight-color: transparent;
    }
    .ca-nav-more__row[aria-current='page'] {
      background: color-mix(in oklab, var(--ca-brand-main) 14%, transparent);
      color: var(--ca-brand-text);
    }
    .ca-nav-more__icon {
      display: flex;
      color: var(--ca-text-secondary);
    }
    .ca-nav-more__row[data-tone='brand'] .ca-nav-more__icon { color: var(--ca-brand-text); }
    .ca-nav-more__row[data-tone='success'] .ca-nav-more__icon { color: var(--ca-semantic-success); }
    .ca-nav-more__row[data-tone='warning'] .ca-nav-more__icon { color: var(--ca-semantic-warning); }
    .ca-nav-more__row[data-tone='error'] .ca-nav-more__icon { color: var(--ca-semantic-error); }
    .ca-nav-more__row[data-tone='info'] .ca-nav-more__icon { color: var(--ca-semantic-info); }
    .ca-nav-more__label {
      flex: 1 1 auto;
      min-width: 0;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
    }
    .ca-nav-more__badge {
      flex: none;
      min-width: var(--ca-space-5);
      box-sizing: border-box;
      padding: 0 var(--ca-space-1-5);
      border-radius: var(--ca-radius-round);
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      line-height: var(--ca-space-5);
      text-align: center;
    }
    .ca-nav-more__badge[data-tone='error'] { background: var(--ca-semantic-error-fill); color: var(--ca-semantic-error-contrast); }
    .ca-nav-more__badge[data-tone='warning'] { background: var(--ca-semantic-warning-fill, var(--ca-semantic-warning)); color: var(--ca-semantic-warning-contrast); }
    .ca-nav-more__badge[data-tone='neutral'] { background: var(--ca-text-secondary); color: var(--ca-surface-base); }
    :global(.ca-nav-more__end) {
      flex: none;
      color: var(--ca-text-hint);
    }
    :global(:dir(rtl) .ca-nav-more__chevron) { transform: scaleX(-1); }
}
</style>
