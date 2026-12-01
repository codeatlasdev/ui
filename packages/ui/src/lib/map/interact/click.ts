// ─── Clicks on the map, told apart from clicks on a pickable object ──────────
import type { MapContext } from "../context.js";
import type { DeckPick } from "../loader.js";
import type { MapPickInfo } from "../types.js";

/** deck.gl's picking result in the shape `MapStage` hands out; `null` where there is no object. */
export function toPick(info: DeckPick | null | undefined): MapPickInfo | null {
	return info?.object
		? {
				x: info.x,
				y: info.y,
				object: info.object,
				index: info.index,
				layerId: info.layer?.id ?? null,
				coordinate: info.coordinate as [number, number] | undefined,
			}
		: null;
}

type MapClick = { lngLat: { lng: number; lat: number }; point: { x: number; y: number } };

/**
 * Calls `fn` for every click on the map with the pickable object under it, or `null`. Picked here
 * rather than through deck.gl's own click, so a tap behaves like a click. A pan is not a click.
 * Returns the unsubscribe function; a stage whose map is not ready yet gets nothing.
 */
export function onMapClick(
	ctx: MapContext,
	fn: (
		point: { lng: number; lat: number; x: number; y: number },
		picked: MapPickInfo | null
	) => void
): () => void {
	const m = ctx.map;
	if (!m) return () => {};
	const handler = (e: MapClick) => {
		const hit = ctx.overlay?.pickObject({ x: e.point.x, y: e.point.y, radius: 3 });
		fn({ ...e.lngLat, x: e.point.x, y: e.point.y }, toPick(hit));
	};
	m.on("click", handler as never);
	return () => void m.off("click", handler as never);
}
