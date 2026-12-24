<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  /** The places a search with no result offers. A modified click stays the browser's. */
  interface Props {
    suggestions: { label: string; href: string }[];
    onpick: (href: string) => void;
  }
  let { suggestions, onpick }: Props = $props();

  function pick(e: MouseEvent, href: string) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const to = linkUrl(href);
    if (to) onpick(to);
  }
</script>

{#if suggestions.length}
  <ul>
    {#each suggestions as s (s.href)}
      <li><a href={linkUrl(s.href)} onclick={(e) => pick(e, s.href)}>{s.label}</a></li>
    {/each}
  </ul>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    ul {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--ca-space-2);
      margin: 0;
      padding: 0 var(--ca-space-4) var(--ca-space-4);
      list-style: none;
    }
    a {
      display: inline-flex;
      align-items: center;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-3);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-pill);
      color: var(--ca-brand-text);
      font-size: var(--ca-font-size-body2);
      text-decoration: none;
    }
}
</style>
