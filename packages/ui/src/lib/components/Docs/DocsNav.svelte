<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { docs } from '../../i18n/groups/docs.js';
  import MethodBadge from './MethodBadge.svelte';
  import type { DocsNavGroup } from './types.js';
  const t = useMessages(docs);

  /**
   * DocsNav: sidebar tree: labelled groups of page links, current page marked with
   * aria-current. Used by DocsShell in the desktop rail and in the mobile Sheet.
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-label'> {
    class?: string;
    groups: DocsNavGroup[];
    pathname: string;
    label?: string;
    /** Called after a link is followed (closes the mobile Sheet). */
    onNavigate?: () => void;
  }

  let { class: className = '', groups, pathname, label, onNavigate, ...rest }: Props = $props();
</script>

<nav {...rest} class="ca-docs-nav {className}" aria-label={label ?? t().docs.nav}>
  {#each groups as group, i (group.label ?? i)}
    {#if group.items.length}
      <div class="ca-docs-nav__group">
        {#if group.label}<p class="ca-docs-nav__label">{group.label}</p>{/if}
        <ul>
          {#each group.items as item (item.href)}
            <li>
              <a
                href={linkUrl(item.href, 'DocsNav')}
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
      color: var(--ca-brand-text);
      background: color-mix(in oklab, var(--ca-brand-main) 10%, transparent);
      font-weight: var(--ca-font-weight-medium);
    }

    .ca-docs-nav__title {
      flex: 1;
      min-width: 0;
    }

    /* Touch: 44px rows (inside the Sheet, where the nav is the main control). */
    @media (pointer: coarse) {
      .ca-docs-nav__link { --x-nav-row: var(--ca-touch-target); }
    }

    @media (prefers-reduced-motion: reduce) {
      .ca-docs-nav__link { transition: none; }
    }
}
</style>
