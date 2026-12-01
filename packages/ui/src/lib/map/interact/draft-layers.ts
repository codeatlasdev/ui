// ─── The deck.gl layers of the polygon being drawn ───────────────────────────
// `@deck.gl/layers` is an optional peer, loaded when a draft first shows; without it the error
// says so and the map keeps working without the preview.

import type { Rgba } from "../color.js";
import type { DraftShape } from "./draft.js";

/** deck.gl colors (alpha 0-255) for the parts of the draft. */
export interface DraftColors {
	stroke: Rgba;
	fill: Rgba;
	handle: Rgba;
}

let warned = false;

/** What editing adds: a small handle at the middle of each edge, and the selected vertex. */
export interface EditExtras {
	mids: [number, number][];
	selected: [number, number] | null;
}

export async function draftLayers(
	shape: DraftShape,
	colors: DraftColors,
	extras?: EditExtras
): Promise<unknown[]> {
	try {
		const { PathLayer, PolygonLayer, ScatterplotLayer } = await import("@deck.gl/layers");
		const layers: unknown[] = [];
		const common = { pickable: false } as const;
		if (shape.polygon)
			layers.push(
				new PolygonLayer({
					...common,
					id: "ca-map-draft-area",
					data: [shape.polygon],
					getPolygon: (d: [number, number][]) => d,
					getFillColor: colors.fill,
					stroked: false,
					updateTriggers: { getFillColor: [colors.fill.join()] },
				})
			);
		const outline = shape.polygon ? [...shape.polygon, shape.polygon[0]] : shape.line;
		if (outline)
			layers.push(
				new PathLayer({
					...common,
					id: "ca-map-draft-line",
					data: [outline],
					getPath: (d: [number, number][]) => d,
					getColor: colors.stroke,
					getWidth: 2,
					widthUnits: "pixels",
					jointRounded: true,
					capRounded: true,
					updateTriggers: { getColor: [colors.stroke.join()] },
				})
			);
		if (shape.handles.length)
			layers.push(
				new ScatterplotLayer({
					...common,
					id: "ca-map-draft-handles",
					data: shape.handles,
					getPosition: (d: [number, number]) => d,
					radiusUnits: "pixels",
					getRadius: 5,
					getFillColor: colors.handle,
					getLineColor: colors.stroke,
					stroked: true,
					lineWidthUnits: "pixels",
					getLineWidth: 2,
					updateTriggers: {
						getFillColor: [colors.handle.join()],
						getLineColor: [colors.stroke.join()],
					},
				})
			);
		if (extras?.mids.length)
			layers.push(
				new ScatterplotLayer({
					...common,
					id: "ca-map-draft-mids",
					data: extras.mids,
					getPosition: (d: [number, number]) => d,
					radiusUnits: "pixels",
					getRadius: 3.5,
					getFillColor: colors.stroke,
					updateTriggers: { getFillColor: [colors.stroke.join()] },
				})
			);
		if (extras?.selected)
			layers.push(
				new ScatterplotLayer({
					...common,
					id: "ca-map-draft-selected",
					data: [extras.selected],
					getPosition: (d: [number, number]) => d,
					radiusUnits: "pixels",
					getRadius: 9,
					filled: false,
					stroked: true,
					getLineColor: colors.stroke,
					lineWidthUnits: "pixels",
					getLineWidth: 2,
					updateTriggers: { getLineColor: [colors.stroke.join()] },
				})
			);
		return layers;
	} catch (cause) {
		if (warned) return [];
		warned = true;
		console.error(
			'[ca-ui] <MapDraw> needs the optional peer "@deck.gl/layers" to preview the shape: install it.',
			cause
		);
		return [];
	}
}
