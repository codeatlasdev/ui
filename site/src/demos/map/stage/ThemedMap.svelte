<script lang="ts">
  import { ScatterplotLayer } from '@deck.gl/layers';
  import { setWorkerUrl } from 'maplibre-gl';
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
  import { deckColor, MapControls, MapStage, mapColors, rgbaCss } from '@codeatlasdev/ui/map';

  // maplibre-gl 6 loads its worker from a separate file a bundler cannot locate: wire it once.
  setWorkerUrl(workerUrl);

  // Offline basemap: a rough coast and the highways between the stores, painted with theme tokens, so no
  // tiles, no token and no hex. `mapColors()` reads the theme: the style is rebuilt when the scheme changes.
  const land = [
    [-58, -12], [-37, -12], [-39, -17.9], [-40.3, -20.3], [-41, -22], [-42, -22.9], [-43.2, -23],
    [-45.4, -23.8], [-46.4, -24], [-48.5, -25.6], [-48.6, -28], [-50.5, -31], [-58, -31], [-58, -12],
  ];
  const roads = [
    [[-49.27, -25.43], [-47.9, -24.5], [-46.63, -23.55], [-44.9, -22.8], [-43.17, -22.91]],
    [[-46.63, -23.55], [-45.9, -21.8], [-43.94, -19.92]],
    [[-43.17, -22.91], [-43.4, -21.7], [-43.94, -19.92]],
  ];
  const styles = $derived.by(() => {
    const c = mapColors();
    const style = {
      version: 8 as const,
      sources: {
        land: { type: 'geojson' as const, data: { type: 'Polygon' as const, coordinates: [land] } },
        roads: { type: 'geojson' as const, data: { type: 'MultiLineString' as const, coordinates: roads } },
      },
      layers: [
        { id: 'sea', type: 'background' as const, paint: { 'background-color': rgbaCss(c.info), 'background-opacity': 0.25 } },
        { id: 'land', type: 'fill' as const, source: 'land', paint: { 'fill-color': rgbaCss(c.surface) } },
        { id: 'roads', type: 'line' as const, source: 'roads', paint: { 'line-color': rgbaCss(c.brand), 'line-width': 1.5 } },
      ],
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
