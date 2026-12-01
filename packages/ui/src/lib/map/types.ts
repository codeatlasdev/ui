/** `[[west, south], [east, north]]` in lng/lat. */
export type MapBounds = [[number, number], [number, number]];

/** Pixels the map keeps clear on each side when fitting (UI that covers the stage). */
export interface MapPadding {
	top: number;
	right: number;
	bottom: number;
	left: number;
}

/** A style URL or an inline style object, for the light and dark scheme. */
export interface MapStyles<S = string | object> {
	light: S;
	dark: S;
}

/**
 * The map object of the engine in use (`maplibre-gl` `Map` or `mapbox-gl` `Map`). Both share the
 * methods this entry uses: `setStyle`, `jumpTo`, `flyTo`, `fitBounds`, `zoomIn`, `zoomOut`,
 * `resetNorth`, `getBearing`, `on`/`off`, `addControl`.
 */
export type MapInstance = import("maplibre-gl").Map;

/** What a pointer is over in a pickable deck.gl layer (`MapStage` `tooltip`, `onlayerhover`, `onlayerclick`). */
export interface MapPickInfo {
	/** Pointer position in pixels, from the top-left of the stage. */
	x: number;
	y: number;
	/** The datum of the layer under the pointer. */
	object: unknown;
	/** Index of `object` in the layer's data. */
	index: number;
	/** `id` of the layer that was hit. */
	layerId: string | null;
	/** `[lng, lat]` under the pointer, when the layer knows it. */
	coordinate?: [number, number];
}

/** A point on the map, from `onmapclick` and `onvertexadd`. */
export interface MapPoint {
	lng: number;
	lat: number;
}

/** A vertex added to the draft polygon; `index` is its place in `draft`. */
export interface MapVertex extends MapPoint {
	index: number;
}

/** A vertex of `MapDraw`'s `draft` changed while editing; `lng`/`lat` is where it is now (where it was, for `remove`). */
export interface MapEdit extends MapPoint {
	type: "move" | "insert" | "remove";
	index: number;
}
