// What an iPhone or iPad needs of a pane while the keyboard is open. Loaded by `ios-keyboard.ts`.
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
 * - With the keyboard open a drag moves the page behind a `<dialog>` pane, and the pane with it: a drag that has
 *   nothing to scroll does nothing.
 */
export function keepPane(node: HTMLElement, signal: AbortSignal): void {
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
	const sync = () => {
		if (!keyboardOpen()) return node.removeEventListener("touchmove", hold);
		if (node.matches("dialog"))
			node.addEventListener("touchmove", hold, { passive: false, signal });
		void import("./keyboard-page.js").then((m) => m.follow());
	};
	window.visualViewport?.addEventListener("resize", sync, { signal });
}
