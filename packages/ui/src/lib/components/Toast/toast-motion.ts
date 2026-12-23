import { type AnimationConfig, flip } from "svelte/animate";
import { cubicOut } from "svelte/easing";
import type { TransitionConfig } from "svelte/transition";
import { canMove, ms } from "../../motion/time.js";

/** A toast that goes (closed, run out, pushed out by a newer one) fades towards its edge (#2652); only fades under reduced motion. */
export function leave(node: HTMLElement): TransitionConfig {
	const way = node.closest(".ca-toaster--top") ? -8 : 8;
	const y = canMove(node) ? way : 0;
	return {
		duration: ms(node, "var(--ca-paint-fast)"),
		css: (t) => `opacity:${t};translate:0 ${(1 - t) * y}px`,
	};
}

/** The toasts around it glide to their new place instead of jumping by its height. */
export const glide = (node: HTMLElement, rects: { from: DOMRect; to: DOMRect }): AnimationConfig =>
	flip(node, rects, {
		duration: canMove(node) ? ms(node, "var(--ca-duration-base)") : 0,
		easing: cubicOut,
	});
