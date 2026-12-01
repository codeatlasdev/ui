// @codeatlasdev/ui/map/layers: ready-made deck.gl layers for `<MapStage layers>`, colored from
// the theme tokens. Each function resolves to a layer, or to `null` after a clear console error
// when an optional peer is missing, so the map keeps working without that layer. Pass the
// promises straight into `layers`; MapStage waits for them.
//
// Optional peers: `@deck.gl/layers` (all but heatLayer), `h3-js` (hexLayer), `@deck.gl/aggregation-layers` (heatLayer).
import { reducedMotion } from "../../stores/reduced-motion.svelte.js";
import type { Rgba } from "../color.js";
import { useMapTheme } from "../theme.svelte.js";
import {
	aggregateCells,
	boundsRing,
	type LngLat,
	pathProgress,
	type Ring,
	valueRange,
	voronoiCells,
} from "./geometry.js";

export type { HexCell, LngLat, Ring } from "./geometry.js";
export { aggregateCells, pathProgress, voronoiCells } from "./geometry.js";

const theme = useMapTheme();

/** deck.gl reads alpha as 0-255; the tokens give 0-1. */
const deck = ([r, g, b, a]: Rgba): Rgba => [r, g, b, Math.round(a * 255)];

/** `token` at `alpha`, read through the theme so a `$derived` that calls a layer follows scheme and preset. */
const tone = (token: string, alpha: number): Rgba => deck(theme.color(token, alpha));

/** `base` as a function of `t` (0-1): faint at 0, solid at 1. `base` is read once, so the accessors stay pure. */
const ramp = ([r, g, b, a]: Rgba, t: number): Rgba => [r, g, b, Math.round(a * (0.15 + 0.85 * t))];

/** Loads optional peers; a missing one is reported once per call and yields `null`. */
async function peers<T extends unknown[]>(
	layer: string,
	loads: { [K in keyof T]: [name: string, load: () => Promise<T[K]>] }
): Promise<T | null> {
	try {
		return (await Promise.all(loads.map(([, load]) => load()))) as T;
	} catch (cause) {
		const names = loads.map(([name]) => `"${name}"`).join(", ");
		console.error(
			`[ca-ui] ${layer} needs the optional peers ${names}: install them. The map is drawn without this layer.`,
			cause
		);
		return null;
	}
}

interface Base<T> {
	data: readonly T[];
	/** Layer id. Keep it stable: deck.gl updates the layer in place instead of recreating it. */
	id?: string;
	/** A design token (`--ca-brand-main`) or any CSS color. */
	token?: string;
	/** Lets `onlayerhover`/`onlayerclick` and `tooltip` of MapStage see the layer. */
	pickable?: boolean;
}

export interface HexLayerOptions<T> extends Base<T> {
	/** Position of a point as `[lng, lat]`. */
	position?: (d: T) => LngLat;
	/** H3 index of a point that already has one. Wins over `position`. */
	cell?: (d: T) => string;
	/** What to average per cell. Default 1 (the mean is then 1: use `count` from the pick info for density). */
	value?: (d: T) => number;
	/** H3 resolution of the cells made from `position`, 0-15. Default 7 (about 5 km² cells). */
	resolution?: number;
}

/**
 * H3 cells filled by the mean `value` of the points inside, faint at the lowest mean and solid at the
 * highest. Needs `h3-js` and `@deck.gl/layers`. The picked object is `{ cell, value, count, polygon }`.
 */
export async function hexLayer<T>(options: HexLayerOptions<T>): Promise<unknown | null> {
	const { data, position, cell, value = () => 1, resolution = 7, id = "ca-hex" } = options;
	const { token = "--ca-brand-main", pickable = false } = options;
	const loaded = await peers<[typeof import("h3-js"), typeof import("@deck.gl/layers")]>(
		"hexLayer",
		[
			["h3-js", () => import("h3-js")],
			["@deck.gl/layers", () => import("@deck.gl/layers")],
		]
	);
	if (!loaded) return null;
	const [h3, { PolygonLayer }] = loaded;
	const toCell =
		cell ??
		((d: T) => {
			const [lng, lat] = (position as (d: T) => LngLat)(d);
			return h3.latLngToCell(lat, lng, resolution);
		});
	const cells = aggregateCells(data, toCell, value).map((c) => ({
		...c,
		polygon: h3.cellToBoundary(c.cell, true) as LngLat[],
	}));
	const [min, max] = valueRange(cells);
	const base = tone(token, 1);
	return new PolygonLayer({
		id,
		data: cells,
		pickable,
		getPolygon: (d: (typeof cells)[number]) => d.polygon,
		getFillColor: (d: (typeof cells)[number]) =>
			ramp(base, max > min ? (d.value - min) / (max - min) : 1),
		getLineColor: base,
		getLineWidth: 1,
		lineWidthUnits: "pixels",
		stroked: true,
		filled: true,
		// The colors are read from the theme when the layer is made: a new scheme changes these
		// keys, and deck.gl recomputes the colors of the same layer.
		updateTriggers: { getFillColor: [base.join(), min, max], getLineColor: [base.join()] },
	});
}

export interface VoronoiLayerOptions<T> extends Base<T> {
	/** Position of a site as `[lng, lat]`. */
	position: (d: T) => LngLat;
	/** Boundary the cells are cut to (for example the outline of a country). Default: the box of the sites plus 10 %. */
	clip?: Ring;
}

/**
 * The area nearest to each site, cut to `clip`: no cell leaves it. Cells are computed in the plane of
 * lng/lat, which suits a country or a city, not a hemisphere. Needs `@deck.gl/layers`. The picked
 * object is `{ site, polygon }`.
 */
export async function voronoiLayer<T>(options: VoronoiLayerOptions<T>): Promise<unknown | null> {
	const { data, position, clip, id = "ca-voronoi", token = "--ca-brand-main" } = options;
	const loaded = await peers<[typeof import("@deck.gl/layers")]>("voronoiLayer", [
		["@deck.gl/layers", () => import("@deck.gl/layers")],
	]);
	if (!loaded) return null;
	const [{ PolygonLayer }] = loaded;
	const sites = data.map(position);
	const cells = voronoiCells(sites, clip ?? boundsRing(sites));
	const items = data.flatMap((site, i) =>
		(cells[i]?.length ?? 0) >= 3 ? [{ site, polygon: cells[i] as Ring }] : []
	);
	const fill = tone(token, 0.18);
	const line = tone(token, 0.7);
	return new PolygonLayer({
		id,
		data: items,
		pickable: options.pickable ?? false,
		getPolygon: (d: (typeof items)[number]) => d.polygon,
		getFillColor: fill,
		getLineColor: line,
		getLineWidth: 1,
		lineWidthUnits: "pixels",
		stroked: true,
		filled: true,
		updateTriggers: { getFillColor: [fill.join()], getLineColor: [line.join()] },
	});
}

export interface HeatLayerOptions<T> extends Base<T> {
	/** Position of a point as `[lng, lat]`. */
	position: (d: T) => LngLat;
	/** Weight of a point. Default 1. */
	weight?: (d: T) => number;
	/** Radius of influence of a point in pixels. Default 30. */
	radius?: number;
	/** Multiplies the weights. Default 1. */
	intensity?: number;
}

/**
 * A kernel-density heatmap in the color of `token`: transparent where nothing is, solid where
 * points pile up. Needs `@deck.gl/aggregation-layers`.
 */
export async function heatLayer<T>(options: HeatLayerOptions<T>): Promise<unknown | null> {
	const { data, position, weight = () => 1, radius = 30, intensity = 1 } = options;
	const { id = "ca-heat", token = "--ca-brand-main" } = options;
	const loaded = await peers<[typeof import("@deck.gl/aggregation-layers")]>("heatLayer", [
		["@deck.gl/aggregation-layers", () => import("@deck.gl/aggregation-layers")],
	]);
	if (!loaded) return null;
	const [{ HeatmapLayer }] = loaded;
	const colorRange = [0, 0.2, 0.4, 0.6, 0.8, 1].map((a) => tone(token, a));
	return new HeatmapLayer({
		id,
		data: data as T[],
		pickable: false,
		getPosition: position,
		getWeight: weight,
		radiusPixels: radius,
		intensity,
		colorRange,
		updateTriggers: { colorRange: [colorRange.map((c) => c.join()).join()] },
	});
}

export interface TripsLayerOptions<T> extends Base<T> {
	/** The route of a trip as `[lng, lat]` points. */
	path: (d: T) => LngLat[];
	/** How much of every route is drawn, 0 to 1 of its length. Animate it for a trip that moves. Default 1. */
	currentTime?: number;
	/** Draw the whole route with no animation. Default: the user's reduced-motion setting. */
	reducedMotion?: boolean;
	/** Line width in pixels. Default 3. */
	width?: number;
}

/**
 * Routes drawn only as far as `currentTime` (0-1 of their length). With reduced motion the whole
 * route shows, whatever `currentTime` says. Needs `@deck.gl/layers`. The picked object is `{ trip, path }`.
 */
export async function tripsLayer<T>(options: TripsLayerOptions<T>): Promise<unknown | null> {
	const { data, path, currentTime = 1, width = 3, id = "ca-trips" } = options;
	const { token = "--ca-brand-main", reducedMotion: still = reducedMotion.value } = options;
	const loaded = await peers<[typeof import("@deck.gl/layers")]>("tripsLayer", [
		["@deck.gl/layers", () => import("@deck.gl/layers")],
	]);
	if (!loaded) return null;
	const [{ PathLayer }] = loaded;
	const progress = still ? 1 : currentTime;
	const items = data.flatMap((trip) => {
		const part = pathProgress(path(trip), progress);
		return part.length >= 2 ? [{ trip, path: part }] : [];
	});
	const color = tone(token, 1);
	return new PathLayer({
		id,
		data: items,
		pickable: options.pickable ?? false,
		getPath: (d: (typeof items)[number]) => d.path,
		getColor: color,
		getWidth: width,
		widthUnits: "pixels",
		capRounded: true,
		jointRounded: true,
		updateTriggers: { getColor: [color.join()] },
	});
}

export interface ArcLayerOptions<T> extends Base<T> {
	/** Where the arc starts, as `[lng, lat]`. */
	from: (d: T) => LngLat;
	/** Where the arc ends, as `[lng, lat]`. */
	to: (d: T) => LngLat;
	/** Line width in pixels, one number or one per datum. Default 2. */
	width?: number | ((d: T) => number);
}

/**
 * Arcs from `from` to `to`, faint at the start and solid at the end so the direction reads. Needs
 * `@deck.gl/layers`. The picked object is the datum.
 */
export async function arcLayer<T>(options: ArcLayerOptions<T>): Promise<unknown | null> {
	const { data, from, to, width = 2, id = "ca-arcs", token = "--ca-brand-main" } = options;
	const loaded = await peers<[typeof import("@deck.gl/layers")]>("arcLayer", [
		["@deck.gl/layers", () => import("@deck.gl/layers")],
	]);
	if (!loaded) return null;
	const [{ ArcLayer }] = loaded;
	const source = tone(token, 0.35);
	const target = tone(token, 1);
	return new ArcLayer({
		id,
		data: data as T[],
		pickable: options.pickable ?? false,
		getSourcePosition: from,
		getTargetPosition: to,
		getWidth: width,
		widthUnits: "pixels",
		getSourceColor: source,
		getTargetColor: target,
		updateTriggers: { getSourceColor: [source.join()], getTargetColor: [target.join()] },
	});
}

export interface ColumnLayerOptions<T> extends Base<T> {
	/** Position of a column as `[lng, lat]`. */
	position: (d: T) => LngLat;
	/** Height of a column. */
	value: (d: T) => number;
	/** Multiplies `value` into meters of height. Default 1. */
	elevationScale?: number;
	/** Radius of a column in meters (a column is a real extent on the ground, unlike a dot). Default 2000. */
	radius?: number;
}

/**
 * Extruded columns as tall as `value`, faint at the lowest value and solid at the highest. The map
 * needs a pitch to show them. Needs `@deck.gl/layers`. The picked object is the datum.
 */
export async function columnLayer<T>(options: ColumnLayerOptions<T>): Promise<unknown | null> {
	const { data, position, value, elevationScale = 1, radius = 2000 } = options;
	const { id = "ca-columns", token = "--ca-brand-main" } = options;
	const loaded = await peers<[typeof import("@deck.gl/layers")]>("columnLayer", [
		["@deck.gl/layers", () => import("@deck.gl/layers")],
	]);
	if (!loaded) return null;
	const [{ ColumnLayer }] = loaded;
	const [min, max] = valueRange(data.map((d) => ({ value: value(d) })));
	const base = tone(token, 1);
	return new ColumnLayer({
		id,
		data: data as T[],
		pickable: options.pickable ?? false,
		getPosition: position,
		getElevation: value,
		getFillColor: (d: T) => ramp(base, max > min ? (value(d) - min) / (max - min) : 1),
		elevationScale,
		radius,
		extruded: true,
		diskResolution: 16,
		updateTriggers: { getFillColor: [base.join(), min, max] },
	});
}
