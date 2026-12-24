<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { docs } from '../../i18n/groups/docs.js';
  import MethodBadge from './MethodBadge.svelte';
  import { untrack } from 'svelte';
  import { readFolds, saveFolds } from './sidebar-scroll.js';
  import type { DocsNavGroup } from './types.js';
  const t = useMessages(docs);

  /**
   * DocsNav: sidebar tree: labelled groups of page links, current page marked with
   * aria-current. Used by DocsShell in the desktop rail and in the mobile Sheet.
   * With `collapsible`, each labelled group is a native `<details>`. The current page's group is open, and so are
   * the groups left open earlier in the tab (`sessionStorage`, per `label`).
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-label'> {
    class?: string;
    groups: DocsNavGroup[];
    pathname: string;
    label?: string;
    /** Folds the labelled groups the reader has not opened, never the current page's. Works without JavaScript. */
    collapsible?: boolean;
    /** Called after a link is followed (closes the mobile Sheet). */
    onNavigate?: () => void;
  }

  let { class: className = '', groups, pathname, label, collapsible = false, onNavigate, ...rest }: Props = $props();

  const key = $derived(`ca-docs-nav:${label ?? t().docs.nav}`);
  let nav = $state<HTMLElement>();
  let kept = $state.raw(untrack(() => readFolds(key, [])));
  const keep = () => nav && (kept = saveFolds(nav, key));
  // A new page starts from what was left open anywhere (the phone menu is a second nav), then adds its own group.
  $effect.pre(() => {
    void pathname;
    if (collapsible) kept = readFolds(key, untrack(() => kept));
  });
  $effect(() => {
    void [pathname, groups];
    if (collapsible) untrack(keep);
  });
</script>

{#snippet links(items: DocsNavGroup['items'])}
  <ul>
    {#each items as item (item.href)}
      <li>
        <a
          href={linkUrl(item.href)}
          class="ca-docs-nav__link"
          aria-current={pathname === item.href ? 'page' : undefined}
          onclick={onNavigate}
        >
          <span class="ca-docs-nav__title">{item.title}</span>
          {#if item.badge}<MethodBadge method={item.badge} variant="plain" />{/if}
        </a>
      </li>
    {/each}
  </ul>
{/snippet}

<nav {...rest} bind:this={nav} data-ca-folds={collapsible ? key : undefined} class={['ca-docs-nav', { 'ca-docs-nav--folding': collapsible }, className]} aria-label={label ?? t().docs.nav}>
  {#each groups as group, i (group.label ?? i)}
    {#if !group.items.length}
      <!-- nothing to list -->
    {:else if collapsible && group.label}
      <details
        class="ca-docs-nav__group"
        data-ca-group={group.label}
        open={group.items.some((item) => item.href === pathname) || kept.includes(group.label)}
        ontoggle={keep}
      >
        <summary class="ca-docs-nav__label">{group.label}</summary>
        {@render links(group.items)}
      </details>
    {:else}
      <div class="ca-docs-nav__group">
        {#if group.label}<p class="ca-docs-nav__label">{group.label}</p>{/if}
        {@render links(group.items)}
      </div>
    {/if}
  {/each}
</nav>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-docs-nav {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-6);
    }

    .ca-docs-nav__label {
      margin: 0 0 var(--ca-space-1-5);
      padding: 0 var(--ca-space-2-5);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      letter-spacing: var(--ca-label-tracking);
      text-transform: var(--ca-label-case);
      color: var(--ca-text-primary);
    }

    .ca-docs-nav--folding { gap: var(--ca-space-1); }

    summary.ca-docs-nav__label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ca-space-2);
      min-height: var(--ca-space-8);
      margin: 0;
      border-radius: var(--ca-radius-sm);
      cursor: pointer;
      list-style: none;
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
    }
    summary::-webkit-details-marker { display: none; }
    summary:hover { background: var(--ca-action-hover); }
    summary::after {
      content: '';
      flex: none;
      width: var(--ca-space-1-5);
      height: var(--ca-space-1-5);
      border: solid currentColor;
      border-width: 0 var(--ca-border-width) var(--ca-border-width) 0;
      rotate: -45deg;
    }
    details[open] > summary::after { rotate: 45deg; }
    details[open] { padding-bottom: var(--ca-space-3); }

    ul {
      display: flex;
      flex-direction: column;
      gap: var(--ca-border-width);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .ca-docs-nav__link {
      --x-nav-row: var(--ca-space-8);
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-height: var(--x-nav-row);
      padding: var(--ca-space-1-5) var(--ca-space-2-5);
      border-radius: var(--ca-radius-sm);
      font-size: var(--ca-font-size-body2);
      line-height: var(--ca-line-height-snug);
      color: var(--ca-text-secondary);
      text-decoration: none;
      transition:
        background var(--ca-paint-fast) var(--ca-ease-standard),
        color var(--ca-paint-fast) var(--ca-ease-standard);
    }

    /* An unlabeled first group starts with a link, whose text sits below the row's top: pull it up so the
       nav's first line is at its top edge, as a label's is, and lines up with the columns beside it (#1790). */
    .ca-docs-nav__group:first-child > ul:first-child > li:first-child > .ca-docs-nav__link {
      margin-block-start: calc(max(var(--ca-space-1-5), (var(--x-nav-row) - 1lh) / 2) * -1);
    }

    .ca-docs-nav__link:hover {
      color: var(--ca-text-primary);
      background: var(--ca-action-hover);
    }

    .ca-docs-nav__link { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); }

    .ca-docs-nav__link[aria-current='page'] {
      color: color-mix(in oklab, var(--ca-brand-text) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
      background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 10%, transparent) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-action-selected));
      font-weight: var(--ca-font-weight-medium);
    }

    .ca-docs-nav__title {
      flex: 1;
      min-width: 0;
    }

    /* Touch: 44px rows (inside the Sheet, where the nav is the main control). */
    @media (pointer: coarse) {
      .ca-docs-nav__link { --x-nav-row: var(--ca-touch-target); }
      summary.ca-docs-nav__label { min-height: var(--ca-touch-target); }
    }

    @media (prefers-reduced-motion: reduce) {
      .ca-docs-nav__link { transition: none; }
    }
}
</style>
