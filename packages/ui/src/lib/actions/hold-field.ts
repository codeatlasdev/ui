/** Scrolls the focused control inside `node` back into view when it takes focus and when the keyboard changes the screen, now included. */
export function revealField(node: HTMLElement, signal: AbortSignal): void {
	const reveal = () => {
		const el = document.activeElement;
		if (node.contains(el)) el?.scrollIntoView({ block: "nearest" });
	};
	window.visualViewport?.addEventListener("resize", reveal, { signal });
	node.addEventListener("focusin", reveal, { signal });
	// This module is downloaded when the layer opens: the keyboard may have come up first (#2901).
	reveal();
}

/** On an iPhone or iPad a field that takes focus inside `node` does not move the page. Nothing elsewhere. */
export function holdPage(node: HTMLElement, signal: AbortSignal): void {
	// Only an iPhone or iPad knows this property, and downloads what it needs.
	if (CSS.supports("-webkit-touch-callout:none"))
		void import("./ios-keyboard.js").then((m) => m.keepPageStill(node, signal));
}
