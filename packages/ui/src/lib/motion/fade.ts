import { cubicOut } from "svelte/easing";
import type { TransitionConfig } from "svelte/transition";
import { canMove, ms } from "./time.js";

/**
 * Svelte transition: fade in while rising `y` px (default 8) over `--ca-duration-base`. No duration
 * under reduced motion.
 * @example `<div in:fadeIn>` · `<div transition:fadeIn={{ y: 16, delay: 80 }}>`
 */
export function fadeIn(
	node: Element,
	{ y = 8, delay = 0, duration }: { y?: number; delay?: number; duration?: number } = {}
): TransitionConfig {
	const el = node as HTMLElement;
	return {
		delay,
		duration: canMove(el) ? (duration ?? ms(el, "var(--ca-duration-base)")) : 0,
		easing: cubicOut,
		css: (t) => `opacity:${t};transform:translateY(${(1 - t) * y}px)`,
	};
}
