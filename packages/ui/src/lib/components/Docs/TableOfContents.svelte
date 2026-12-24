<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { docs } from '../../i18n/groups/docs.js';
  import { ChevronDown } from '@lucide/svelte';
  import type { DocsHeading } from './types.js';
  const t = useMessages(docs);

  /**
   * TableOfContents: "On this page" index with scrollspy.
   *
   * `variant="rail"` (desktop, sticky column) lists every heading.
   * `variant="inline"` (phones/tablets) is a collapsible disclosure that shows the current
   * section in its summary, so the reader always knows where they are.
   * Renders nothing for pages with fewer than 2 headings.
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-label'> {
    headings: DocsHeading[];
    label?: string;
    variant?: 'rail' | 'inline';
    class?: string;
  }

  let { headings, label, variant = 'rail', class: className = '', ...rest }: Props = $props();

  let active = $state<string | null>(null);
  let details = $state<HTMLDetailsElement | null>(null);

  const activeHeading = $derived(headings.find((h) => h.id === active) ?? headings[0]);

  // The active heading is the last one above the reading line, at the top fifth of the viewport. The observed box
  // has no top, so a heading changes side once, however far one scroll goes (#2285).
  $effect(() => {
    const els = headings.flatMap((h) => document.getElementById(h.id) ?? []);
    active = els[0]?.id ?? null;
    if (!els.length) return;
    const observer = new IntersectionObserver(
      ([{ rootBounds }]) => {
        const line = rootBounds?.bottom ?? 0;
        active = (els.findLast((el) => el.getBoundingClientRect().top <= line) ?? els[0]).id;
      },
      { rootMargin: '1000000px 0px -78% 0px' }
    );
    for (const el of els) observer.observe(el);
    return () => observer.disconnect();
  });

  function pick() {
    if (details) details.open = false;
  }
</script>

{#snippet list()}
  <ul class="ca-toc__list">
    {#each headings as h (h.id)}
      <li class={{ 'ca-toc__sub': h.depth === 3 }}>
        <a href="#{h.id}" aria-current={active === h.id ? 'location' : undefined} onclick={pick}>{h.text}</a>
      </li>
    {/each}
  </ul>
{/snippet}

{#if headings.length > 1}
  {#if variant === 'inline'}
    <details {...rest} class="ca-toc ca-toc--inline {className}" bind:this={details}>
      <summary>
        <span class="ca-toc__summary-label">{label ?? t().docs.toc}</span>
        <span class="ca-toc__current">{activeHeading?.text}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <nav aria-label={label ?? t().docs.toc}>{@render list()}</nav>
    </details>
  {:else}
    <nav {...rest} class="ca-toc ca-toc--rail {className}" aria-label={label ?? t().docs.toc}>
      <p class="ca-toc__label">{label ?? t().docs.toc}</p>
      {@render list()}
    </nav>
  {/if}
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-toc__label {
      margin: 0 0 var(--ca-space-3);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      letter-spacing: var(--ca-label-tracking);
      text-transform: var(--ca-label-case);
      color: var(--ca-text-primary);
    }

    .ca-toc__list {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .ca-toc a {
      display: block;
      padding: var(--ca-space-1) 0 var(--ca-space-1) var(--ca-space-3-5);
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-line-height-relaxed);
      color: var(--ca-text-secondary);
      text-decoration: none;
      border-radius: var(--ca-radius-xs);
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
      transition: color var(--ca-paint-fast) var(--ca-ease-standard);
    }

    .ca-toc a:hover { color: var(--ca-text-primary); }
    .ca-toc a[aria-current='location'] { color: color-mix(in oklab, var(--ca-brand-text) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary)); }

    .ca-toc__sub a { padding-left: var(--ca-space-7); }

    /* Rail: a thin guide line with the active item marked in brand. */
    .ca-toc--rail { padding: var(--ca-space-6) 0 var(--ca-space-12); }

    .ca-toc--rail .ca-toc__list { border-left: var(--ca-border-width) solid var(--ca-outline-subtle); }

    .ca-toc--rail a {
      margin-left: calc(var(--ca-border-width) * -1);
      border-left: var(--ca-border-width) solid transparent;
    }

    .ca-toc--rail a[aria-current='location'] { border-left-color: color-mix(in oklab, var(--ca-brand-main) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary)); }

    /* Inline: disclosure card. 44px summary target, current section visible while collapsed. */
    .ca-toc--inline {
      margin: 0 0 var(--ca-space-6);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-lg);
      background: var(--ca-surface-raised);
    }

    .ca-toc--inline summary {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: var(--ca-space-2-5);
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-3-5);
      border-radius: var(--ca-radius-lg);
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
      cursor: pointer;
      list-style: none;
      font-size: var(--ca-font-size-body2);
    }

    .ca-toc--inline summary::-webkit-details-marker { display: none; }

    .ca-toc__summary-label {
      flex-shrink: 0;
      font-weight: var(--ca-font-weight-semibold);
      color: var(--ca-text-primary);
    }

    /* A basis in `em`: at large text sizes, where the label leaves too little, the section takes a line of its own. */
    .ca-toc__current {
      flex: 1 1 8em;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--ca-text-secondary);
    }

    .ca-toc--inline summary :global(svg) {
      flex-shrink: 0;
      color: var(--ca-text-hint);
      transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
    }

    .ca-toc--inline[open] summary :global(svg) { transform: rotate(180deg); }

    .ca-toc--inline[open] summary { border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle); }

    .ca-toc--inline nav {
      max-height: min(calc(var(--ca-vh) * 0.5), var(--ca-toc-inline-max-height, 22rem));
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: var(--ca-space-2) var(--ca-space-1);
    }

    .ca-toc--inline a {
      display: flex;
      align-items: center;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-2-5);
      border-radius: var(--ca-radius-sm);
    }

    .ca-toc--inline .ca-toc__sub a { padding-left: var(--ca-space-6); }

    @media (prefers-reduced-motion: reduce) {
      .ca-toc a,
      .ca-toc--inline summary :global(svg) { transition: none; }
    }
}
</style>
