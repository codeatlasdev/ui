// What an iPhone or iPad needs so an open keyboard does not move the page. Loaded by `keyboardAware`, only there.
import { takesKeys } from "../stores/keyboard-detector.js";

/** A finger that moved this far was scrolling. */
const TAP = 10;

/** A screen at least this tall keeps a header, a field and some content over the keyboard. */
const ROOMY = 480;

/** The field being focused now, by a tap or hidden from iOS: shared, since a pane and a layer around it both listen. */
let own: HTMLElement | undefined;

const keyboardOpen = () => document.documentElement.hasAttribute("data-ca-keyboard");

/**
 * iOS pans the page to a field it focuses itself, so the header of a full-screen pane left the screen and slid back.
 * - A tap focuses the field first, without a scroll; the tap goes on and places the caret.
 * - A field focused another way (the arrows over the keyboard, a script) is transparent for two frames: iOS does not
 *   move the page to what cannot be seen.
 */
export function keepPageStill(node: HTMLElement, signal: AbortSignal): void {
	let from: Touch | undefined;
	/** The text field an event is about. A phone on its side has room for the field alone: in a pane that shares the screen
	 *  with bars, iOS brings it up (#2872). */
	const held = ({ target }: Event) => {
		const field = (target as Element).closest<HTMLElement>("input,textarea,[contenteditable]");
		return takesKeys(field) && (innerHeight >= ROOMY || node.matches(":modal")) ? field : null;
	};

	node.addEventListener("touchstart", (e) => (from = e.changedTouches[0]), {
		passive: true,
		signal,
	});
	node.addEventListener(
		"touchend",
		(e) => {
			const to = e.changedTouches[0] as Touch;
			const field = held(e);
			if (!from || !field || field === document.activeElement) return;
			if (Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY) >= TAP) return;
			own = field;
			field.focus({ preventScroll: true });
			own = undefined;
		},
		// iOS waits only for a listener that is not passive: with a passive one it had focused the field, and moved the page.
		{ passive: false, signal }
	);
	node.addEventListener(
		"focusin",
		(e) => {
			const field = held(e);
			if (!field || field === own || keyboardOpen()) return;
			own = field;
			const { opacity } = field.style;
			field.style.opacity = "0";
			requestAnimationFrame(() =>
				requestAnimationFrame(() => {
					field.style.opacity = opacity;
					own = undefined;
				})
			);
		},
		{ signal }
	);

	void import("./ios-pane.js").then((m) => m.keepPane(node, signal));
}
