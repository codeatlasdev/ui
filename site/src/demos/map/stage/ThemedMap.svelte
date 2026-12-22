<script lang="ts">
  import { ScatterplotLayer } from '@deck.gl/layers';
  import { setWorkerUrl } from 'maplibre-gl';
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
  import { deckColor, MapControls, MapStage, mapColors, rgbaCss } from '@codeatlasdev/ui/map';

  // maplibre-gl 6 loads its worker from a separate file a bundler cannot locate: wire it once.
  setWorkerUrl(workerUrl);

  // Offline basemap: one background layer painted with the surface token, so no tiles, no token and
  // no hex. `mapColors()` reads the theme, so the style is rebuilt when the scheme or preset changes.
  const styles = $derived.by(() => {
    const background = rgbaCss(mapColors().surface);
    const style = {
      version: 8 as const,
      sources: {},
      layers: [{ id: 'bg', type: 'background' as const, paint: { 'background-color': background } }],
    };
    return { light: style, dark: style };
  });

  const stores = [
    { name: 'Sao Paulo', coordinates: [-46.63, -23.55], sales: 90 },
    { name: 'Rio', coordinates: [-43.17, -22.91], sales: 70 },
    { name: 'Belo Horizonte', coordinates: [-43.94, -19.92], sales: 45 },
    { name: 'Curitiba', coordinates: [-49.27, -25.43], sales: 38 },
  ];

  // `mapColors()` reads the theme, so this re-runs when the scheme or preset changes.
  const layers = $derived.by(() => {
    const c = mapColors();
    return [
      new ScatterplotLayer({
        id: 'stores',
        data: stores,
        getPosition: (d: (typeof stores)[number]) => d.coordinates as [number, number],
        getRadius: (d: (typeof stores)[number]) => d.sales * 600,
        getFillColor: deckColor(c.brandMuted),
        getLineColor: deckColor(c.brand),
        stroked: true,
        lineWidthMinPixels: 2,
      }),
    ];
  });
</script>

<div class="stage">
  <MapStage
    {styles}
    {layers}
    label="Store map"
    fit={[[-50, -26], [-42, -19]]}
    padding={{ top: 24, right: 24, bottom: 24, left: 24 }}
  >
    <MapControls />
  </MapStage>
</div>

<style>
  .stage { --stage-height: 360px; width: 100%; height: var(--stage-height); border-radius: var(--ca-radius-lg); overflow: hidden; }
</style>
