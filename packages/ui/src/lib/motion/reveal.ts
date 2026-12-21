import { attachable } from "../actions/attachable.js";
import { canMove, easing, ms } from "./time.js";

export interface EntranceOptions {
	/** Rise in px the element travels while it fades in. Default 8. */
	y?: number;
	/** Duration as a CSS time or token. Default `var(--ca-duration-base)`. */
	duration?: string;
}

export interface RevealOptions extends EntranceOptions {
	/** Share of the element that must be in view before it plays, 0 to 1. Default 0.15. */
	threshold?: number;
}

export interface StaggerOptions extends EntranceOptions {
	/** Delay in ms between one child and the next. Default 40. */
	step?: number;
	/** `'mount'` (default) plays at once; `'view'` waits until the parent is 15% in view, once. */
	on?: "mount" | "view";
}

/**
 * The hidden state lives in a paused Web Animation, never in a style attribute: with no JavaScript
 * (SSR) nothing ever hides the element, and a finished entrance is cancelled so no opacity or
 * transform is left behind.
 */
function entrance(node: HTMLElement, o: EntranceOptions, delay = 0): Animation | undefined {
	const duration = ms(node, o.duration ?? "var(--ca-duration-base)");
	if (duration <= 0) return;
	const anim = node.animate(
		[
			{ opacity: 0, transform: `translateY(${o.y ?? 8}px)` },
			{ opacity: 1, transform: "none" },
		],
		{ duration, delay, easing: easing(node, "var(--ca-ease-decelerate)"), fill: "both" }
	);
	anim.pause();
	anim.onfinish = () => anim.cancel();
	return anim;
}

/** Plays `anims` once `node` is `threshold` in view. Returns the stop function. */
function whenSeen(node: Element, threshold: number, anims: Animation[]) {
	const io = new IntersectionObserver(
		(entries) => {
			if (!entries.some((e) => e.isIntersecting)) return;
			io.disconnect();
			for (const a of anims) a.play();
		},
		{ threshold }
	);
	io.observe(node);
	return () => io.disconnect();
}

/**
 * Fades the element in and up once, when 15% of it first enters the viewport. Plays once, ignores
 * `prefers-reduced-motion: reduce` by not animating at all, and shows the element as it is without
 * JavaScript.
 * @example `<section {@attach reveal()}>` · `<section {@attach reveal({ threshold: 0.4, y: 16 })}>`
 */
export const reveal = /* @__PURE__ */ attachable<HTMLElement, RevealOptions | undefined>(
	(node, options = {}) => {
		if (!canMove(node)) return;
		const anim = entrance(node, options);
		if (!anim) return;
		const stop = whenSeen(node, options.threshold ?? 0.15, [anim]);
		return {
			destroy() {
				stop();
				anim.cancel();
			},
		};
	}
);

/**
 * Cascades the children of the element: each fades in and up 40 ms after the one before it.
 * Children present when the action runs take part. Reduced motion shows them all at once.
 * @example `<ul {@attach stagger()}>` · `<ul {@attach stagger({ step: 80, on: 'view' })}>`
 */
export const stagger = /* @__PURE__ */ attachable<HTMLElement, StaggerOptions | undefined>(
	(node, options = {}) => {
		if (!canMove(node)) return;
		const step = options.step ?? 40;
		const anims = [...node.children].flatMap((child, i) => {
			const a = entrance(child as HTMLElement, options, i * step);
			return a ? [a] : [];
		});
		const stop = options.on === "view" ? whenSeen(node, 0.15, anims) : undefined;
		if (!stop) for (const a of anims) a.play();
		return {
			destroy() {
				stop?.();
				for (const a of anims) a.cancel();
			},
		};
	}
);
