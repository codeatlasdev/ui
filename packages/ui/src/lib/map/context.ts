import { getContext, setContext } from "svelte";
import type { DeckOverlay, DeckPick } from "./loader.js";
import type { MapInstance } from "./types.js";

const KEY = Symbol("ca-map");

/** Shared by `MapStage` with its children (`MapControls`). `map` is null until the engine has loaded. */
export interface MapContext {
	readonly map: MapInstance | null;
	/** The deck.gl overlay once a layer has been added, else null (for picking). */
	readonly overlay: DeckOverlay | null;
	/** `flyTo`, or `jumpTo` under `prefers-reduced-motion`. */
	move(options: Record<string, unknown>): void;
	/** Draws `layers` next to the stage's own, replacing what `key` set before (an empty array removes them). */
	setLayers(key: string, layers: unknown[]): void;
	/** Calls `fn` for every pointer move over the deck.gl layers. Returns the unsubscribe function. */
	onHover(fn: (info: DeckPick) => void): () => void;
}

export function setMapContext(ctx: MapContext): void {
	setContext(KEY, ctx);
}

export function getMapContext(): MapContext {
	const ctx = getContext<MapContext | undefined>(KEY);
	if (!ctx) throw new Error("[ca-ui] <MapControls> must be rendered inside <MapStage>.");
	return ctx;
}
