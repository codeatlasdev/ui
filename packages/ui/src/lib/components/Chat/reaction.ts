import type { Snippet } from "svelte";

/** One chip of a `ReactionBar`. */
export interface Reaction {
	/** The character shown, and the key `ontoggle` receives. */
	emoji: string;
	count?: number;
	mine?: boolean;
	/** Drawn instead of the `emoji` string (a fixed set of icon reactions). */
	icon?: Snippet;
	/** Its accessible name. Default: `emoji`. */
	label?: string;
}
