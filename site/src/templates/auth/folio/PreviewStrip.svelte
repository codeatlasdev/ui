<script lang="ts">
  import { type Draft, TRADES } from './data';
  import Artwork from './Artwork.svelte';
  import Portrait from './Portrait.svelte';

  // The phone's preview: who, where and one piece of work, just above the publish button.
  let { draft }: { draft: Draft } = $props();
</script>

<aside class="folio-strip" style:--folio-accent="var(--ca-cat-{draft.accent})" aria-label="Preview of your page">
  <Portrait />
  <div class="folio-strip__who">
    <p class="folio-strip__name">{draft.name || 'Your name'}</p>
    <p>{TRADES[draft.trade].label}</p>
    <p class="folio-strip__url">folio.site/{draft.address || 'you'}</p>
  </div>
  <div class="folio-strip__art"><Artwork trade={draft.trade} n={0} /></div>
</aside>

<style>
  .folio-strip {
    --folio-strip-art: var(--ca-space-20);
    display: flex;
    align-items: center;
    gap: var(--ca-space-3);
    padding: var(--ca-space-3);
    border-radius: var(--ca-radius-xl);
    background: color-mix(in oklab, var(--folio-accent) 14%, var(--ca-surface-raised));
  }
  .folio-strip__who { flex: 1; min-width: 0; }
  p { margin: 0; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .folio-strip__name { font-family: var(--ca-font-display); font-size: var(--ca-font-size-lg); font-weight: var(--ca-font-weight-heading); color: var(--ca-text-primary); }
  .folio-strip__url { font-family: var(--ca-font-mono); color: var(--ca-text-primary); }
  .folio-strip__art { overflow: hidden; border-radius: var(--ca-radius-md); width: var(--folio-strip-art); height: var(--folio-strip-art); flex: none; }
  @media (min-width: 900px) { .folio-strip { display: none; } }
</style>
