<script lang="ts">
  /**
   * The visible part of a data wait: a brand mark and, after `captionIn` ms, a "Still loading…" line.
   * Shared by `ContentLoader` and `LoadingBoundary mode="brand"`. The caption is also spoken once through
   * the package live region (`announce`), so this adds no `role=status` of its own.
   */
  import type { Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { spinner } from '../../i18n/groups/spinner.js';
  import { announce } from '../../utils/announce.js';
  const t = useMessages(spinner);

  interface Props {
    /** Show the caption this long (ms) after the mark appears. `Infinity` never shows it. */
    captionIn?: number;
    caption?: string;
    mark?: Snippet;
  }

  let { captionIn = Infinity, caption, mark }: Props = $props();

  let late = $state(false);
  let text = $derived(caption ?? t().spinner.stillLoading);

  $effect(() => {
    if (!Number.isFinite(captionIn)) return;
    const timer = setTimeout(() => {
      late = true;
      announce(text);
    }, Math.max(0, captionIn));
    return () => clearTimeout(timer);
  });
</script>

<div class="ca-content-loader__brand">
  <span class="ca-content-loader__mark" aria-hidden="true">
    {#if mark}{@render mark()}{:else}<span class="ca-content-loader__pulse"></span>{/if}
  </span>
  {#if late}<p class="ca-content-loader__caption">{text}</p>{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-content-loader__brand {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--ca-space-3);
    }
    .ca-content-loader__mark {
      display: inline-grid;
      place-items: center;
      inline-size: var(--ca-touch-target);
      block-size: var(--ca-touch-target);
    }
    .ca-content-loader__pulse {
      inline-size: 100%;
      block-size: 100%;
      border-radius: var(--ca-radius-pill);
      background: var(--ca-brand-main);
      animation: ca-content-loader-pulse calc(var(--ca-duration-loop) * var(--ca-paint-scale, 1)) var(--ca-ease-standard) infinite;
    }
    .ca-content-loader__caption {
      margin: 0;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
    }
    @keyframes ca-content-loader-pulse {
      0%, 100% { transform: scale(0.5); opacity: 0.4; }
      50% { transform: scale(1); opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-content-loader__pulse { animation: none; transform: scale(0.75); opacity: var(--ca-content-loader-pulse-opacity, 0.7); }
    }
    :global(:root[data-ca-perf="low"]) .ca-content-loader__pulse { animation: none; transform: scale(0.75); opacity: var(--ca-content-loader-pulse-opacity, 0.7); }
    @media (forced-colors: active) {
      .ca-content-loader__pulse { background: Highlight; }
    }
}
</style>
