// What an iPhone or iPad needs of a pane while the keyboard is open. Loaded by `ios-keyboard.ts`.
import { takesKeys } from "../stores/keyboard-detector.js";

const keyboardOpen = () => document.documentElement.hasAttribute("data-ca-keyboard");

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
 * - iOS tells the new height when the keyboard has left: until then the pane stood short, over a blank band. Once no
 *   field has the focus the pane takes the screen back, and the keyboard slides off it.
 * - With the keyboard open a drag moves the page behind a `<dialog>` pane, and the pane with it: a drag that has
 *   nothing to scroll does nothing.
 */
export function keepPane(node: HTMLElement, signal: AbortSignal): void {
	node.addEventListener(
		"focusout",
		() =>
			requestAnimationFrame(() => {
				if (!keyboardOpen() || takesKeys()) return;
				const html = document.documentElement;
				// The page, and the bottom bar that hides under a keyboard (`bottom-nav-keyboard.ts`).
				for (const el of document.querySelectorAll("[data-ca-keyboard]"))
					el.removeAttribute("data-ca-keyboard");
				html.removeAttribute("data-ca-nav-away");
				html.style.setProperty("--ca-app-h", `${html.clientHeight}px`);
				for (const gone of ["app-top", "viewport-gap", "kb-inset"])
					html.style.setProperty(`--ca-${gone}`, "0px");
				// A field tapped before the keyboard has left keeps it open, and iOS has nothing new to tell.
				document.addEventListener(
					"focusin",
					() => window.visualViewport?.dispatchEvent(new Event("resize")),
					{ once: true }
				);
			}),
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
