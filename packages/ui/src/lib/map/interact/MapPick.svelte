<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { getMapContext } from '../context.js';
  import type { MapPickInfo, MapPoint } from '../types.js';
  import { onMapClick, toPick } from './click.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onclick' | 'class' | 'role'> {
    class?: string;
    /** Content shown next to the pointer while it is over an object of a `pickable` layer. */
    tooltip?: Snippet<[MapPickInfo]>;
    /** The pointer moved over a `pickable` layer (the picked object) or left it (`null`). */
    onhover?: (info: MapPickInfo | null) => void;
    /** A click on an object of a `pickable` layer. A click on it is not a map click. */
    onclick?: (info: MapPickInfo) => void;
    /** A click on the map that did not hit a pickable object: the longitude and latitude under the pointer. */
    onmapclick?: (point: MapPoint) => void;
  }

  let { class: className = '', tooltip, onhover, onclick, onmapclick, ...rest }: Props = $props();

  const ctx = getMapContext();
  let hover = $state.raw<MapPickInfo | null>(null);
  let box = $state.raw({ width: 0, height: 0 });

  $effect(() => {
    if (!ctx.map) return;
    return ctx.onHover((info) => {
      const picked = toPick(info);
      if (!picked && !hover) return;
      hover = picked;
      onhover?.(picked);
    });
  });

  $effect(() => {
    return onMapClick(ctx, ({ lng, lat }, picked) => {
      if (picked) onclick?.(picked);
      else onmapclick?.({ lng, lat });
    });
  });

  // The stage's size decides which side of the pointer the tooltip opens on.
  $effect(() => {
    const el = ctx.map?.getContainer();
    if (!el) return;
    const read = () => (box = { width: el.clientWidth, height: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  });
</script>

{#if tooltip && hover}
  <div {...rest}
    class="ca-map__tooltip {className}"
    role="tooltip"
    style:--ca-map-tip-x="{hover.x}px"
    style:--ca-map-tip-y="{hover.y}px"
    data-flip-x={hover.x > box.width / 2 ? '' : undefined}
    data-flip-y={hover.y > box.height / 2 ? '' : undefined}
  >
    {@render tooltip(hover)}
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Beside the pointer, never under it: the pointer must keep reaching the layer. */
    .ca-map__tooltip {
      position: absolute;
      left: var(--ca-map-tip-x);
      top: var(--ca-map-tip-y);
      transform: translate(var(--ca-space-3), var(--ca-space-3));
      z-index: 2;
      --ca-map-tip-max-width: 240px;
      max-width: var(--ca-map-tip-max-width);
      padding: var(--ca-space-1-5) var(--ca-space-2-5);
      border: var(--ca-border-width) solid var(--ca-glass-border);
      border-radius: var(--ca-radius-sm);
      background: var(--ca-tooltip-bg);
      color: var(--ca-tooltip-fg);
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-line-height-body);
      box-shadow: var(--ca-shadow-md);
    }
    /* The stage's overlay lets pointers through to its children: not to this one. */
    :global(.ca-map__overlay) > .ca-map__tooltip {
      pointer-events: none;
    }
    .ca-map__tooltip[data-flip-x] {
      transform: translate(calc(-100% - var(--ca-space-3)), var(--ca-space-3));
    }
    .ca-map__tooltip[data-flip-y] {
      transform: translate(var(--ca-space-3), calc(-100% - var(--ca-space-3)));
    }
    .ca-map__tooltip[data-flip-x][data-flip-y] {
      transform: translate(calc(-100% - var(--ca-space-3)), calc(-100% - var(--ca-space-3)));
    }
}
</style>
