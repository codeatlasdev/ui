// What an iPhone or iPad needs so an open keyboard does not move the page. Loaded by `keyboardAware`, only there.
import { takesKeys } from "../stores/keyboard-detector.js";

/** A finger that moved this far was scrolling. */
const TAP = 10;

/** The field being focused now, by a tap or hidden from iOS: shared, since a pane and a layer around it both listen. */
let own: HTMLElement | undefined;

const keyboardOpen = () => document.documentElement.hasAttribute("data-ca-keyboard");

/** The text field an event is about, unless it has the focus already. */
function fieldOf(target: EventTarget | null): HTMLElement | null {
	const field =
		target instanceof Element
			? target.closest<HTMLElement>("input,textarea,[contenteditable]")
			: null;
	return takesKeys(field) ? field : null;
}

/** Whether something between the touched element and the pane has content of its own to scroll. */
function scrolls(from: Element, pane: Element): boolean {
	for (let el: Element | null = from; el && el !== pane; el = el.parentElement) {
		const { overflowX, overflowY } = getComputedStyle(el);
		if (/auto|scroll/.test(overflowY) && el.scrollHeight > el.clientHeight) return true;
		if (/auto|scroll/.test(overflowX) && el.scrollWidth > el.clientWidth) return true;
	}
	return false;
}

/**
 * iOS pans the page to a field it focuses itself, so the header of a full-screen pane left the screen and slid back.
 * - A tap focuses the field first, without a scroll; the tap goes on and places the caret.
 * - A field focused another way (the arrows over the keyboard, a script) is transparent for two frames: iOS does not
 *   move the page to what cannot be seen.
 * - With the keyboard open a drag moves the page behind a `<dialog>` pane, and the pane with it: a drag that has
 *   nothing to scroll does nothing.
 */
export function keepPageStill(node: HTMLElement, signal: AbortSignal): void {
	let from: Touch | undefined;

	node.addEventListener("touchstart", (e) => (from = e.changedTouches[0]), {
		passive: true,
		signal,
	});
	node.addEventListener(
		"touchend",
		(e) => {
			const to = e.changedTouches[0];
			const field = fieldOf(e.target);
			if (!from || !to || !field || field === document.activeElement) return;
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
			const field = fieldOf(e.target);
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

	// Listening only while the keyboard is open: a listener that is not passive makes every scroll wait for it.
	const hold = (e: TouchEvent) => {
		if (
			e.touches.length === 1 &&
			e.target instanceof Element &&
			!e.target.matches("[type=range]") &&
			!scrolls(e.target, node)
		)
			e.preventDefault();
	};
	const sync = () =>
		keyboardOpen()
			? node.addEventListener("touchmove", hold, { passive: false, signal })
			: node.removeEventListener("touchmove", hold);
	if (node.matches("dialog")) window.visualViewport?.addEventListener("resize", sync, { signal });
}
