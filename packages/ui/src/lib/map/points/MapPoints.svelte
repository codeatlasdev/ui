<script lang="ts">
  // Internal: the points of a `pointLayer` as text. The canvas cannot be reached by a keyboard, so this list sits
  // over the map, hidden until it takes focus; the hovered point's name shows as a label.
  import { mapPoints } from '../../i18n/groups/mapPoints.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { hovered, type MapPointList } from './state.svelte.js';

  let { layer }: { layer: unknown } = $props();
  const t = useMessages(mapPoints);
  const CAP = 200;
  const points = $derived((layer as { props: { caPoints: MapPointList } }).props.caPoints);
  const under = $derived(points.items[hovered.get(points.id) ?? -1]?.label);
</script>

<ul class="ca-map-points ca-sr-only ca-sr-only--focusable" aria-label={t().mapPoints.list}>
  {#each points.items.slice(0, CAP) as item, i (i)}
    <li>
      {#if points.pickable}
        <button type="button" aria-pressed={item.selected} onclick={item.pick} onfocus={() => hovered.set(points.id, i)} onblur={() => hovered.delete(points.id)}>{item.label}</button>
      {:else}{item.label}{/if}
    </li>
  {/each}
</ul>
{#if under}<p class="ca-map-points__name" aria-hidden="true">{under}</p>{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-map-points:focus-within {
      position: absolute;
      inset-block-start: var(--ca-space-2);
      inset-inline-start: var(--ca-space-2);
      z-index: 2;
      max-height: calc(100% - 2 * var(--ca-space-2));
      overflow: auto;
      margin: 0;
      padding: var(--ca-space-1);
      list-style: none;
      background: var(--ca-surface-raised);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-md);
    }
    .ca-map-points button {
      display: block;
      width: 100%;
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-3);
      border: 0;
      border-radius: var(--ca-radius-sm);
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      text-align: start;
    }
    .ca-map-points button[aria-pressed='true'] { background: var(--ca-action-selected); }
    .ca-map-points__name {
      position: absolute;
      inset-block-end: var(--ca-space-3);
      inset-inline: 0;
      z-index: 1;
      width: fit-content;
      max-width: calc(100% - 2 * var(--ca-space-3));
      margin: 0 auto;
      padding: var(--ca-space-1) var(--ca-space-3);
      background: var(--ca-surface-raised);
      color: var(--ca-text-primary);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-md);
      font-size: var(--ca-font-size-body2);
      pointer-events: none;
    }
}
</style>
