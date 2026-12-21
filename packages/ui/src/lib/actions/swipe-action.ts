import { commits, trackDrag } from "../primitives/gesture.js";
import { reducedMotion } from "../stores/reduced-motion.svelte.js";
import { devWarn } from "../utils/dev-warn.js";
import { attachable } from "./attachable.js";

export interface SwipeActionOptions {
	/** Pixels the row must be dragged to the left (to the right in RTL). Default 96. */
	threshold?: number;
	/** Vertical drift that cancels the swipe, in pixels: a finger that is scrolling, not swiping. Default 24. */
	maxDrift?: number;
	/** Pointer types that swipe. Default `["touch", "pen"]`: a mouse has the button. */
	pointerTypes?: string[];
	/** Called with the `swipeaction` event. */
	onswipeaction?: (e: CustomEvent<SwipeActionDetail>) => void;
}

/** `event.detail` of the `swipeaction` event. */
export interface SwipeActionDetail {
	source: "swipe" | "button";
}

/** The element inside the row that does the same thing as the swipe (a keyboard and screen reader path). */
const FALLBACK = "[data-ca-swipe-fallback]";

/**
 * Swipe a list row to run its action (archive, delete): fires a `swipeaction` CustomEvent, and calls
 * `onswipeaction` with it, when the row is
 * dragged `threshold` px against the reading direction with at most `maxDrift` px of vertical drift.
 * The row follows the finger (`translate`, plus `--ca-swipe-progress` 0 to 1 for a backdrop) and springs
 * back on release, whether it fired or not: the handler removes or marks the row. Touch and pen only.
 *
 * A swipe is never the only way in: put the same action on a visible button inside the row and mark it
 * `data-ca-swipe-fallback`. Clicking it fires the same event with `detail.source === "button"`, so one
 * handler serves both (a dev warning names the row that has no such button). Pair the handler with
 * `undoable` so the archive can be taken back.
 * @example `<li {@attach swipeAction({ onswipeaction: archive })}>…<button data-ca-swipe-fallback>Archive</button></li>`
 */
export const swipeAction = /* @__PURE__ */ attachable<
	HTMLElement,
	SwipeActionOptions | undefined,
	{ onswipeaction?: (e: CustomEvent<SwipeActionDetail>) => void }
>((node, param) => {
	let opts = param ?? {};
	const rtl = getComputedStyle(node).direction === "rtl";
	const dir = rtl ? 1 : -1;
	const threshold = () => opts.threshold ?? 96;
	const fire = (source: SwipeActionDetail["source"]) => {
		const event = new CustomEvent<SwipeActionDetail>("swipeaction", { detail: { source } });
		node.dispatchEvent(event);
		opts.onswipeaction?.(event);
	};

	const prevTouchAction = node.style.touchAction;
	node.style.touchAction = "pan-y";

	const reset = () => {
		node.style.transition = reducedMotion.value
			? "none"
			: "translate var(--ca-duration-base) var(--ca-ease-decelerate)";
		node.style.removeProperty("translate");
		node.style.removeProperty("--ca-swipe-progress");
		node.removeAttribute("data-ca-swiping");
	};

	const stop = trackDrag(node, () => ({
		axis: "x",
		direction: dir,
		maxCross: opts.maxDrift ?? 24,
		pointerTypes: opts.pointerTypes ?? ["touch", "pen"],
		onStart() {
			node.style.transition = "none";
			node.setAttribute("data-ca-swiping", "");
		},
		onMove(d) {
			node.style.translate = `${d.dx}px`;
			node.style.setProperty(
				"--ca-swipe-progress",
				String(Math.min(1, Math.max(0, (d.dx * dir) / threshold())))
			);
		},
		onEnd(d) {
			const went = d.dx * dir;
			reset();
			if (commits(went, threshold())) fire("swipe");
		},
		onCancel: reset,
	}));

	const onClick = (e: MouseEvent) => {
		if ((e.target as Element).closest(FALLBACK) && node.contains(e.target as Node)) fire("button");
	};
	node.addEventListener("click", onClick);
	if (!node.querySelector(FALLBACK))
		devWarn(
			"swipe-action-fallback",
			"swipeAction row without a button: add one inside the row with data-ca-swipe-fallback so keyboard and screen reader users can run the same action."
		);

	return {
		update(next) {
			opts = next ?? {};
		},
		destroy() {
			stop();
			node.removeEventListener("click", onClick);
			node.style.touchAction = prevTouchAction;
			node.style.removeProperty("translate");
			node.style.removeProperty("transition");
			node.style.removeProperty("--ca-swipe-progress");
			node.removeAttribute("data-ca-swiping");
		},
	};
});
