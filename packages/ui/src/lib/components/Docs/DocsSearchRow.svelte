<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import { CornerDownLeft, FileText, Hash } from '@lucide/svelte';
  import type { DocsSearchResult } from './search.js';

  /** One option of `DocsSearch`: a page, or a section of one. */
  interface Props {
    result: DocsSearchResult;
    id: string;
    active: boolean;
    /** The pointer moved over the row: it takes the selection. */
    onpoint: () => void;
    onpick: () => void;
  }

  let { result: r, id, active, onpoint, onpick }: Props = $props();
</script>

<!-- The combobox input drives the list (aria-activedescendant). The option is a real link,
     so middle-click / Ctrl-click / copy link work; plain clicks route through `onselect`.
     Hover follows the pointer on `mousemove`, not `mouseenter`: a row that merely appears or
     slides under a stationary pointer (results render, dialog animates in) fires mouseenter
     and would steal the keyboard selection. -->
<li role="none">
  <a
    href={linkUrl(r.href)}
    role="option"
    tabindex="-1"
    {id}
    aria-selected={active}
    class={['ca-docs-search__result', { 'ca-docs-search__result--on': active, 'ca-docs-search__result--nested': r.nested }]}
    data-highlighted={active ? '' : undefined}
    onmousemove={onpoint}
    onclick={(e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      onpick();
    }}
  >
    <span class="ca-docs-search__icon">
      {#if r.kind === 'page'}<FileText size={16} />{:else}<Hash size={16} />{/if}
    </span>
    <span class="ca-docs-search__text">
      <span class="ca-docs-search__head">
        <span class="ca-docs-search__title">{r.title}</span>
        <!-- Under its own page the name is on screen already; a screen reader still hears it. -->
        <span class={r.nested ? 'ca-sr-only' : 'ca-docs-search__context'}>{r.context}</span>
      </span>
      {#if r.line}<span class="ca-docs-search__line">{r.line}</span>{/if}
    </span>
    {#if active}<span class="ca-docs-search__enter"><CornerDownLeft size={14} /></span>{/if}
  </a>
</li>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-docs-search__result {
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      min-height: var(--ca-space-12);
      padding: var(--ca-space-2) var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      color: var(--ca-text-primary);
      text-decoration: none;
      cursor: pointer;
    }

    .ca-docs-search__result--on {
      background: color-mix(in oklab, var(--ca-brand-main) 12%, transparent);
    }

    .ca-docs-search__result--nested { margin-inline-start: var(--ca-space-6); }

    .ca-docs-search__icon { display: flex; color: var(--ca-text-hint); }
    .ca-docs-search__result--on .ca-docs-search__icon,
    .ca-docs-search__enter { color: var(--ca-brand-text); }
    .ca-docs-search__enter { display: none; }

    .ca-docs-search__text {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }

    .ca-docs-search__head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      column-gap: var(--ca-space-2);
    }

    .ca-docs-search__title {
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      overflow-wrap: anywhere;
    }

    .ca-docs-search__context,
    .ca-docs-search__line {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }

    .ca-docs-search__line {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    /* Desktop: the palette-style dialog of DocsSearch. */
    @media (min-width: 900px) {
      .ca-docs-search__result { min-height: var(--ca-touch-target); }
      .ca-docs-search__enter { display: flex; }
    }
}
</style>
