<script lang="ts">
  // Harness: MapStage + MapControls with an offline style per scheme, exposing the map handle.
  import MapStage from './MapStage.svelte';
  import MapControls from './MapControls.svelte';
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
    withTooltip = false,
    ondraft,
    ...rest
  }: {
    onready?: (m: GlMap) => void;
    height?: number;
    controls?: Record<string, unknown>;
    withTooltip?: boolean;
    ondraft?: (d: [number, number][]) => void;
    [k: string]: unknown;
  } = $props();

  let draft = $state<[number, number][]>([]);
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
    tooltip={withTooltip ? tip : undefined}
    bind:draft
    {...rest}
  >
    <MapControls {...controls} />
  </MapStage>
</div>
