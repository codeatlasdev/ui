import type { LngLat } from "../layers/geometry.js";
import { type Base, peers, tone } from "../layers/shared.js";
import MapPoints from "./MapPoints.svelte";
import { hovered, type MapPointList } from "./state.svelte.js";

export interface PointLayerOptions<T> extends Base<T> {
	/** Position of a point as `[lng, lat]`. */
	position: (d: T) => LngLat;
	/** Which points are chosen: bigger, with a thicker edge. */
	selected?: (d: T) => boolean;
	/** Name of a point. With it MapStage shows it under the pointer and lists the points for the keyboard. */
	label?: (d: T) => string;
	/** A point was clicked, or chosen from the keyboard list. */
	onselect?: (d: T) => void;
	/** Radius in pixels. Default 7. */
	radius?: number;
}

/**
 * Pins as dots with an edge in the surface color. The hovered and the selected points differ by size and edge, not
 * by color alone. Pickable unless `pickable: false`. Needs `@deck.gl/layers`. The picked object is the datum.
 */
export async function pointLayer<T>(options: PointLayerOptions<T>): Promise<unknown | null> {
	const { data, position, selected = () => false, label, onselect, radius = 7 } = options;
	const { id = "ca-points", token = "--ca-brand-main", pickable = true } = options;
	// Read before the first await: a `$derived` that builds the layer follows the hover.
	const over = hovered.get(id);
	const fill = tone(token, 1);
	const edge = tone("--ca-surface-base", 1);
	const chosenEdge = tone("--ca-text-primary", 1);
	const loaded = await peers<[typeof import("@deck.gl/layers")]>("pointLayer", [
		["@deck.gl/layers", () => import("@deck.gl/layers")],
	]);
	if (!loaded) return null;
	const [{ ScatterplotLayer }] = loaded;
	const marked = data.map(selected);
	const points: MapPointList | undefined =
		label && data.length
			? {
					id,
					items: data.map((d, i) => ({
						label: label(d),
						selected: onselect ? marked[i] : undefined,
						pick: () => onselect?.(d),
					})),
					pickable: !!onselect,
				}
			: undefined;
	const is = (i: number) => (marked[i] ? 2 : over === i ? 1 : 0);
	return new ScatterplotLayer({
		id,
		data: data as T[],
		pickable,
		// Read by MapStage, not by deck.gl.
		caPoints: points,
		caOverlay: points && MapPoints,
		getPosition: position,
		radiusUnits: "pixels",
		lineWidthUnits: "pixels",
		stroked: true,
		getRadius: (_: T, { index }: { index: number }) => radius * [1, 1.3, 1.5][is(index)]!,
		getLineWidth: (_: T, { index }: { index: number }) => [1.5, 2.5, 3.5][is(index)]!,
		getFillColor: fill,
		getLineColor: (_: T, { index }: { index: number }) => (is(index) ? chosenEdge : edge),
		onClick: (info: { object?: T }) => {
			if (info.object !== undefined) onselect?.(info.object);
		},
		onHover: (info: { index: number }) => {
			hovered.set(id, info.index);
		},
		updateTriggers: {
			getRadius: [marked.join(), over],
			getLineWidth: [marked.join(), over],
			getLineColor: [marked.join(), over, edge.join()],
			getFillColor: [fill.join()],
		},
	} as ConstructorParameters<typeof ScatterplotLayer<T>>[0]);
}
