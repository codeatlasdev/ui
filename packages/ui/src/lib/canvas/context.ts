import { getContext, setContext } from "svelte";
import type { CanvasState } from "./state.svelte.js";

const KEY = Symbol("ca-canvas");

export function provideCanvas(state: CanvasState): void {
	setContext(KEY, state);
}

/** The canvas the component sits in. Throws outside a `<Canvas>`: a control with no canvas does nothing. */
export function useCanvas(): CanvasState {
	const state = getContext<CanvasState | undefined>(KEY);
	if (!state) throw new Error("[ca-ui] This component must be used inside <Canvas>.");
	return state;
}
