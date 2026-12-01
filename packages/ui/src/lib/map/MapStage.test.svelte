<script lang="ts">
  import { untrack } from 'svelte';
  // Harness: MapStage + MapControls with an offline style per scheme, exposing the map handle.
  import MapStage from './MapStage.svelte';
  import MapControls from './MapControls.svelte';
  import { MapDraw, MapPick } from './interact/index.js';
  import { setWorkerUrl, type Map as GlMap } from 'maplibre-gl';
  // The engine's own stylesheet is unlayered, like the one an app loads: it must not win over the stage's rules.
  import 'maplibre-gl/dist/maplibre-gl.css';
  // maplibre-gl 6 ships its worker as a separate module and cannot find it once a bundler moves the
  // package: the app wires it once (`setWorkerUrl`), as every bundler recipe in its docs does.
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
  setWorkerUrl(workerUrl);

  let {
    onready,
    height = 300,
    controls,
    tooltip = false,
    pick,
    draw,
    ondraft,
    initialDraft,
    ...rest
  }: {
    onready?: (m: GlMap) => void;
    height?: number;
    controls?: Record<string, unknown>;
    /** Render MapPick with a tooltip snippet. */
    tooltip?: boolean;
    /** Props of MapPick; rendered when set. */
    pick?: Record<string, unknown>;
    /** Props of MapDraw; rendered when set. */
    draw?: Record<string, unknown>;
    ondraft?: (d: [number, number][]) => void;
    /** The draft MapDraw starts with, for editing a saved polygon. */
    initialDraft?: [number, number][];
    [k: string]: unknown;
  } = $props();

  let draft = $state<[number, number][]>(untrack(() => initialDraft ?? []));
  $effect(() => ondraft?.($state.snapshot(draft) as [number, number][]));

  const empty = (name: string, bg: string) => ({
    version: 8 as const,
    name,
    sources: {},
    layers: [{ id: 'bg', type: 'background' as const, paint: { 'background-color': bg } }],
  });
</script>

{#snippet tip(info: { object: unknown })}
  <span data-testid="tip">{(info.object as { name: string }).name}</span>
{/snippet}

<div style="width: 400px; height: {height}px">
  <MapStage
    engine="maplibre"
    styles={{ light: empty('light', '#ffffff'), dark: empty('dark', '#000000') }}
    center={[-46.6, -23.5]}
    zoom={4}
    label="Test map"
    onmapready={(m) => onready?.(m as GlMap)}
    {...rest}
  >
    <MapControls {...controls} />
    {#if pick || tooltip}
      <MapPick tooltip={tooltip ? tip : undefined} {...pick} />
    {/if}
    {#if draw}
      <MapDraw bind:draft {...draw} />
    {/if}
  </MapStage>
</div>
