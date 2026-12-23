<script lang="ts">
  import { Lock } from '@lucide/svelte';
  import Artwork from './Artwork.svelte';
  import { type Draft, TRADES } from './data';
  import Portrait from './Portrait.svelte';

  // The visitor's own public page, drawn from what they type. Sample work and prices until they replace them.
  let { draft }: { draft: Draft } = $props();
  const trade = $derived(TRADES[draft.trade]);
  const first = $derived(draft.name.trim().split(' ')[0]);
</script>

<figure class="folio-page" style:--folio-accent="var(--ca-cat-{draft.accent})">
  <div class="folio-page__bar">
    <Lock size={12} aria-hidden="true" />
    <span>folio.site/<strong>{draft.address || 'you'}</strong></span>
  </div>
  <div class="folio-page__body">
    <header>
      <Portrait />
      <div class="folio-page__who">
        <p class={['folio-page__name', { 'is-empty': !draft.name }]}>{draft.name || 'Your name'}</p>
        <p class="folio-page__sub">{trade.label}, taking work from 11 January</p>
      </div>
    </header>
    <p class="folio-page__headline">{trade.headline}</p>
    <ul class="folio-page__works">
      {#each trade.works as work, i (work)}
        <li><div><Artwork trade={draft.trade} n={i as 0 | 1 | 2} /></div><span>{work}</span></li>
      {/each}
    </ul>
    <dl>
      {#each trade.services as service (service.name)}
        <div><dt>{service.name}</dt><dd>from {service.price}</dd></div>
      {/each}
    </dl>
    <p class="folio-page__write">Write to {first || 'me'}</p>
  </div>
  <figcaption>Sample work and prices. You replace them after publishing.</figcaption>
</figure>

<style>
  .folio-page {
    --folio-page-w: calc(var(--ca-space-unit) * 128);
    --folio-page-lead: calc(var(--ca-space-unit) * 44);
    --folio-page-thumb: calc(var(--ca-space-unit) * 21);
    width: 100%;
    max-width: var(--folio-page-w);
    margin: 0;
    color: var(--ca-text-primary);
  }
  .folio-page__bar {
    display: flex;
    align-items: center;
    gap: var(--ca-space-2);
    padding: var(--ca-space-3) var(--ca-space-6);
    border-radius: var(--ca-radius-xl) var(--ca-radius-xl) 0 0;
    background: color-mix(in oklab, var(--folio-accent) 16%, var(--ca-surface-raised));
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-caption);
  }
  .folio-page__body {
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-4);
    padding: var(--ca-space-6);
    border-radius: 0 0 var(--ca-radius-xl) var(--ca-radius-xl);
    background: var(--ca-surface-raised);
  }
  header { display: flex; align-items: center; gap: var(--ca-space-4); }
  .folio-page__who { min-width: 0; }
  p, ul, dl, dd { margin: 0; padding: 0; }
  dl { display: flex; flex-direction: column; gap: var(--ca-space-1); }
  .folio-page__name { font-family: var(--ca-font-display); font-size: var(--ca-font-size-h2); font-weight: var(--ca-font-weight-heading); letter-spacing: var(--ca-heading-tracking); line-height: var(--ca-line-height-tight); overflow-wrap: anywhere; }
  .folio-page__name.is-empty { color: var(--ca-text-hint); }
  .folio-page__sub, figcaption { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .folio-page__headline { font-family: var(--ca-font-display); font-size: var(--ca-font-size-h3); font-weight: var(--ca-font-weight-semibold); line-height: var(--ca-line-height-snug); text-wrap: balance; }
  ul { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: var(--ca-space-3); }
  li { font-size: var(--ca-font-size-caption); }
  li div { overflow: hidden; border-radius: var(--ca-radius-lg); height: var(--folio-page-thumb); margin-bottom: var(--ca-space-1); }
  li:first-child { grid-column: 1 / -1; }
  li:first-child div { height: var(--folio-page-lead); }
  dl div { display: flex; justify-content: space-between; gap: var(--ca-space-3); padding: var(--ca-space-2) var(--ca-space-3); border-radius: var(--ca-radius-md); background: var(--ca-surface-sunken); font-size: var(--ca-font-size-body2); }
  dd { font-variant-numeric: tabular-nums; }
  .folio-page__write { align-self: start; padding: var(--ca-space-2) var(--ca-space-5); border-radius: var(--ca-radius-pill); background: color-mix(in oklab, var(--folio-accent) 16%, var(--ca-surface-raised)); font-weight: var(--ca-font-weight-semibold); }
  figcaption { margin-top: var(--ca-space-4); }
</style>
