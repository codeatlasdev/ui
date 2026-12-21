import type { HTMLAttributes } from "svelte/elements";

/** The props `RouteProgress` and the `/kit` `NavigationProgress` share. Other attributes go to the root `<div>`. */
export interface RouteProgressOptions extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"class" | "hidden"
> {
	/** `indeterminate` slides a segment (default). `determinate` trickles a value, completes, holds and fades. */
	mode?: "indeterminate" | "determinate";
	/** Wait this long (ms) before showing the bar; faster navigations show nothing. */
	delay?: number;
	/** Same as `delay`, named with its unit for `mode="determinate"`; wins when both are set. */
	delayMs?: number;
	/** Determinate: ms between trickle steps. */
	trickleMs?: number;
	/** Determinate: ms the bar rests at 100 % once the navigation ends. */
	holdMs?: number;
	/** Determinate: ms of the fade-out after the hold. Instant under reduced motion. */
	fadeMs?: number;
	/** Accessible name. Defaults to a localised "Loading…". */
	label?: string;
	class?: string;
}
