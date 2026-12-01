<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { Compass, LocateFixed, Minus, Plus } from '@lucide/svelte';
  import IconButton from '../components/Button/IconButton.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { map as mapMessages } from '../i18n/groups/map.js';
  import { announce } from '../utils/announce.js';
  import { getMapContext } from './context.js';
  const t = useMessages(mapMessages);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'aria-label'> {
    /** Show the geolocate button (asks for the location permission on click). */
    locate?: boolean;
    /** Corner of the map the column sits in. Default `'top-right'`. */
    position?: 'top-right' | 'bottom-right' | 'bottom-left' | 'top-left';
    /** Button size, for dense products. Default `'lg'`. */
    size?: 'sm' | 'md' | 'lg';
    class?: string;
  }

  let { locate = false, position = 'top-right', size = 'lg', class: className = '', ...rest }: Props = $props();

  const icon = $derived(size === 'lg' ? 18 : 16);
  const ctx = getMapContext();
  const ready = $derived(ctx.map !== null);

  // Bearing drives the compass needle; kept as state so rotating the map re-renders it.
  let bearing = $state(0);
  $effect(() => {
    const m = ctx.map;
    if (!m) return;
    const sync = () => (bearing = m.getBearing());
    sync();
    m.on('rotate', sync);
    return () => void m.off('rotate', sync);
  });

  function step(delta: number) {
    const m = ctx.map;
    if (m) ctx.move({ zoom: m.getZoom() + delta, duration: 250, essential: true });
  }

  function resetNorth() {
    ctx.move({ bearing: 0, pitch: 0, duration: 300 });
  }

  function geolocate() {
    navigator.geolocation?.getCurrentPosition(
      (p) => ctx.move({ center: [p.coords.longitude, p.coords.latitude], zoom: 14 }),
      () => announce(t().map.locateFailed, 'assertive')
    );
  }
</script>

<div {...rest} class="ca-map-controls ca-map-controls--{position} {className}" role="group" aria-label={t().map.controls}>
  <IconButton {size} aria-label={t().map.zoomIn} disabled={!ready} onclick={() => step(1)}>
    <Plus size={icon} />
  </IconButton>
  <IconButton {size} aria-label={t().map.zoomOut} disabled={!ready} onclick={() => step(-1)}>
    <Minus size={icon} />
  </IconButton>
  <IconButton {size} aria-label={t().map.resetNorth} disabled={!ready} onclick={resetNorth}>
    <span class="ca-map-controls__needle" style:--ca-map-bearing="{-bearing}deg"><Compass size={icon} /></span>
  </IconButton>
  {#if locate}
    <IconButton {size} aria-label={t().map.locate} disabled={!ready} onclick={geolocate}>
      <LocateFixed size={icon} />
    </IconButton>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-map-controls {
      position: absolute;
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
    }
    .ca-map-controls--top-right { top: var(--ca-space-4); right: var(--ca-space-4); }
    .ca-map-controls--top-left { top: var(--ca-space-4); left: var(--ca-space-4); }
    .ca-map-controls--bottom-right { bottom: var(--ca-space-4); right: var(--ca-space-4); }
    .ca-map-controls--bottom-left { bottom: var(--ca-space-4); left: var(--ca-space-4); }

    .ca-map-controls__needle {
      display: inline-flex;
      transform: rotate(var(--ca-map-bearing, 0deg));
    }

    @media (prefers-reduced-motion: no-preference) {
      .ca-map-controls__needle {
        transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
      }
    }
}
</style>
