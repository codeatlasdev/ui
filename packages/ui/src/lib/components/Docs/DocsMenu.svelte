<script lang="ts">
  /**
   * DocsMenu: the phone menu of `DocsHeader`. With a sidebar tree, the sections are pills over it. With none (a landing
   * page, a gallery) the sections are the menu: a full-width row each, with the section's `icon` and `description`.
   */
  import { linkUrl } from '../../utils/safe-url.js';
  import type { Snippet } from 'svelte';
  import { docs } from '../../i18n/groups/docs.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import IconTile from '../IconTile/IconTile.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import DocsNav from './DocsNav.svelte';
  import type { DocsNavGroup, DocsSection } from './types.js';
  const t = useMessages(docs);

  interface Props {
    open: boolean;
    sections: DocsSection[];
    active?: string;
    groups: DocsNavGroup[];
    collapsibleNav: boolean;
    pathname: string;
    footer?: Snippet;
  }
  let { open = $bindable(), sections, active, groups, collapsibleNav, pathname, footer }: Props = $props();

  const tree = $derived(groups.some((g) => g.items.length));
  const close = () => (open = false);

  /** The menu opens at the current page, like the sidebar of a wide screen. A frame later: the sheet is not shown yet. */
  function atCurrentPage(nav: HTMLElement) {
    const frame = requestAnimationFrame(() =>
      nav.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'center' })
    );
    return () => cancelAnimationFrame(frame);
  }
</script>

<Sheet bind:open title={t().docs.navigation}>
  {#if sections.length > 1}
    <nav class="ca-docs-sheet-sections" data-rows={tree ? undefined : ''} aria-label={t().docs.sections}>
      {#each sections as s (s.id)}
        <a href={linkUrl(s.href)} aria-current={s.id === active ? 'page' : undefined} onclick={close}>
          {#if tree}{s.label}{:else}
            {#if s.icon}<IconTile icon={s.icon} />{/if}
            <span class="ca-x-docs-row">
              <span>{s.label}</span>
              {#if s.description}<span class="ca-x-docs-row__about">{s.description}</span>{/if}
            </span>
          {/if}
        </a>
      {/each}
    </nav>
  {/if}
  {#if tree}
    <DocsNav {groups} {pathname} collapsible={collapsibleNav} label={sections.find((s) => s.id === active)?.label ?? t().docs.nav} onNavigate={close} {@attach atCurrentPage} />
  {/if}
  {@render footer?.()}
</Sheet>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Over a tree: pills that wrap, so no section waits behind a sideways scroll. */
    .ca-docs-sheet-sections {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ca-space-2);
      margin-bottom: var(--ca-space-4);
      padding-bottom: var(--ca-space-4);
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
    }

    a {
      display: inline-flex;
      align-items: center;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-4);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-pill);
      color: var(--ca-text-primary);
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      text-decoration: none;
    }

    a[aria-current='page'] {
      border-color: transparent;
      background: color-mix(in oklab, var(--ca-brand-fill) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
      color: color-mix(in oklab, var(--ca-brand-contrast) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-surface-base));
    }

    /* No tree: the sections are the menu. The row's fill runs past the text, which stays on the title's edge. */
    .ca-docs-sheet-sections[data-rows] {
      flex-direction: column;
      gap: var(--ca-space-1);
      margin: 0 calc(var(--ca-space-2) * -1);
      padding: 0;
      border: none;
    }

    [data-rows] > a {
      gap: var(--ca-space-3);
      padding: var(--ca-space-2);
      border: none;
      border-radius: var(--ca-radius-md);
      font-size: var(--ca-font-size-body1);
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
    }
    [data-rows] > a:hover { background: var(--ca-action-hover); }
    [data-rows] > a[aria-current='page'] {
      background: color-mix(in oklab, color-mix(in oklab, var(--ca-brand-main) 10%, transparent) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-action-selected));
      color: color-mix(in oklab, var(--ca-brand-text) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
    }

    .ca-x-docs-row { display: grid; min-width: 0; line-height: var(--ca-line-height-snug); }
    .ca-x-docs-row__about {
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-regular);
    }

    @media (prefers-reduced-motion: reduce) {
      [data-rows] > a { transition: none; }
    }
}
</style>
