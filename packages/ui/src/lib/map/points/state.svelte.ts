// What a `pointLayer` tells MapStage besides what deck.gl draws.
import { SvelteMap } from "svelte/reactivity";

export interface MapPointList {
	id: string;
	items: { label: string; selected: boolean | undefined; pick: () => void }[];
	/** The points can be chosen: they are buttons. */
	pickable: boolean;
}

/** Index under the pointer by layer id (-1 or absent: none). */
export const hovered = new SvelteMap<string, number>();
