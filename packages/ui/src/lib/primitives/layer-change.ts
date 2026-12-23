import { untrack } from "svelte";
import { type LayerChange, openLayers } from "./layer.js";

/** What a layer sends on `document` when it moved without opening or closing (a menu opened again at another point). */
export const LAYER_MOVED = "ca-layer-moved";

/**
 * Subscribes to the open layers: `listener` runs when one opens or closes, and in the next frame when one moved: a menu
 * opened again elsewhere, a scroll or a resize that took it along or flipped it (#2685). It gets the open layers and
 * their rects. Hosts that draw outside the DOM (native views over a webview) park or snapshot them from here. Returns
 * the unsubscribe function.
 */
export function onLayerChange(listener: (change: LayerChange) => void): () => void {
	if (typeof document === "undefined") return () => {};
	let told = "";
	let frame = 0;
	const tell = (change: LayerChange) => {
		told = JSON.stringify(change);
		// A layer opens inside an effect: the state the listener reads is not that effect's to follow.
		untrack(() => listener(change));
	};
	const changed = (e: Event) => tell((e as CustomEvent<LayerChange>).detail);
	const moved = () => {
		// The layer is placed in this frame at the latest, so it is read in the next.
		frame ||= requestAnimationFrame(() => {
			frame = requestAnimationFrame(() => {
				frame = 0;
				const now = openLayers();
				if (now.count && JSON.stringify(now) !== told) tell(now);
			});
		});
	};
	document.addEventListener("layerchange", changed);
	document.addEventListener(LAYER_MOVED, moved);
	addEventListener("scroll", moved, true);
	addEventListener("resize", moved);
	return () => {
		cancelAnimationFrame(frame);
		document.removeEventListener("layerchange", changed);
		document.removeEventListener(LAYER_MOVED, moved);
		removeEventListener("scroll", moved, true);
		removeEventListener("resize", moved);
	};
}
