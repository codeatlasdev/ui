// The Sheet drag's parts that are not its state: the gesture that starts on the body (#2342) and the snap
// point a release settles on.
import { commits } from "../../primitives/gesture.js";

/** Index of the snap height (px) closest to `height`. */
export function nearestPoint(heights: readonly number[], height: number): number {
	let best = 0;
	for (let i = 1; i < heights.length; i++)
		if (Math.abs(heights[i] - height) < Math.abs(heights[best] - height)) best = i;
	return best;
}

/** Whether a release at `velocity` (px/ms) after `distance` closes a sheet of this height: 30% of it, or a flick. */
export const leaves = (distance: number, height: number, velocity: number) =>
	commits(distance, height * 0.3, velocity, 0.5);

/** Where a touch is, across the panel's way and along it. */
export type At = (touch: Touch) => [across: number, along: number];

/** Whether `el` keeps a finger that goes the panel's way: it can still scroll that way, or wants it for itself. */
export type Keeps = (el: Element, style: CSSStyleDeclaration) => boolean;

const keepsDown: Keeps = (el, style) =>
	style.touchAction === "pan-x" ||
	el.scrollTop > 0 ||
	// A `column-reverse` scroller (a chat log) rests at 0 at its bottom: its top is negative.
	(style.flexDirection === "column-reverse" &&
		el.scrollTop > el.clientHeight - el.scrollHeight + 1);

export interface BodyDrag {
	/** Read at each touch: `swipeToDismiss`, reduced motion, the bottom-sheet layout. */
	enabled(): boolean;
	start(x: number, y: number, t: number): void;
	move(x: number, y: number, t: number): void;
	end(cancelled: boolean): void;
}

/** What has a gesture of its own under a finger. */
const CONTROLS =
	'a[href],button,input,textarea,select,label,summary,video,audio,canvas,iframe,[draggable="true"],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="slider"],[role="separator"],[role="switch"],[role="tab"],[role="option"],[role="menuitem"]';

/** Whether a drag from `from` belongs to the panel: nothing up to `root` can scroll that way or wants the finger. */
function free(from: Element, root: HTMLElement, keeps: Keeps): boolean {
	if (from.closest("dialog") !== root.closest("dialog") || from.closest(CONTROLS)) return false;
	if (getSelection()?.isCollapsed === false) return false;
	for (let el: Element | null = from; el && root.contains(el); el = el.parentElement) {
		const style = getComputedStyle(el);
		// The root's own is not the finger's: a modal `<dialog>` takes none, so the page behind stays put.
		if ((el !== root && style.touchAction === "none") || keeps(el, style)) return false;
	}
	return true;
}

/**
 * Hands a touch on a panel over to its drag when it starts the panel's way with nothing left to scroll.
 * Touch events, not pointer events: the browser cancels a pointer once it scrolls, and only a non-passive
 * `touchmove` can stop that. A mouse is left alone (dragging text selects it).
 */
export function bodyDrag(
	drag: BodyDrag,
	at: At = (t) => [t.clientX, t.clientY],
	keeps = keepsDown
) {
	return (node: HTMLElement): (() => void) => {
		let from: [x: number, y: number, target: Element] | null = null;
		let taken = false;
		let active = false;

		function stop(cancelled: boolean) {
			from = null;
			taken = false;
			if (active) drag.end(cancelled);
			active = false;
		}

		function onStart(e: TouchEvent) {
			stop(true);
			const t = e.touches[0];
			// A touch on a dialog's scrim is targeted at the dialog, above its box.
			const scrim = e.target === node && t.clientY < node.getBoundingClientRect().top;
			if (e.touches.length === 1 && !scrim && drag.enabled())
				from = [...at(t), e.target as Element];
		}

		function onMove(e: TouchEvent) {
			if (!from) return;
			if (e.touches.length !== 1) return stop(true);
			const [x, y] = at(e.touches[0]);
			const dx = x - from[0];
			const dy = y - from[1];
			if (!taken) {
				if (!dx && !dy) return;
				if (dy < Math.abs(dx) || !e.cancelable || !free(from[2], node, keeps)) return stop(true);
				taken = true;
			}
			e.preventDefault();
			// The first 8 px are slop: a tap that jitters is not a flick.
			if (!active && dy < 8) return;
			if (!active) drag.start(from[0], from[1], e.timeStamp);
			active = true;
			drag.move(x, y, e.timeStamp);
		}

		const onEnd = () => stop(false);
		const onCancel = () => stop(true);
		node.addEventListener("touchstart", onStart, { passive: true });
		node.addEventListener("touchmove", onMove, { passive: false });
		node.addEventListener("touchend", onEnd);
		node.addEventListener("touchcancel", onCancel);
		return () => {
			node.removeEventListener("touchstart", onStart);
			node.removeEventListener("touchmove", onMove);
			node.removeEventListener("touchend", onEnd);
			node.removeEventListener("touchcancel", onCancel);
		};
	};
}
