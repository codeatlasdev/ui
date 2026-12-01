import { getContext, setContext } from "svelte";

/** What a `RailList` tells the tiles inside it: they can be reordered, and which node describes the keyboard drag. */
export interface RailListContext {
	instructionsId: string;
}

const KEY = Symbol("ca-rail-list");

export const setRailListContext = (ctx: RailListContext) => setContext(KEY, ctx);
export const getRailListContext = () => getContext<RailListContext | undefined>(KEY);
