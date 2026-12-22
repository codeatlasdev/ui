import { viewport } from "../stores/viewport.svelte.js";
import { attachable } from "./attachable.js";

/** The elements that pad for the keyboard now: one inside another leaves it to the outer one (#2224). */
const aware = new WeakSet<Element>();

/** Whether an ancestor in the same layer already pads. A `<dialog>` or a popover sits in a layer of its own. */
function isNested(node: Element): boolean {
	for (let el: Element | null = node; el; el = el.parentElement) {
		if (el !== node && aware.has(el)) return true;
		if (el.matches("dialog,[popover]")) return false;
	}
	return false;
}

/** The bottom padding the stylesheet gives, less the home indicator: an open keyboard covers it. */
function ownPadding(node: HTMLElement): string {
	node.style.setProperty("--ca-safe-bottom", "0px");
	const own = getComputedStyle(node).paddingBottom || "0px";
	node.style.removeProperty("--ca-safe-bottom");
	return own;
}

/**
 * Keeps an element (composer, sticky action bar, full-screen pane) above the on-screen keyboard: while it is open,
 * adds `--ca-kb-inset` to the element's own bottom padding, and scrolls the focused field inside it back into view.
 * Inside another element that does it, it adds nothing. Starts the viewport store if nobody did.
 * @example `<form {@attach keyboardAware()}>…</form>`
 */
export const keyboardAware = /* @__PURE__ */ attachable<HTMLElement>((node) => {
	viewport.init();
	aware.add(node);
	const stop = $effect.root(() => {
		$effect(() => {
			if (!viewport.keyboardOpen || isNested(node)) return;
			const inline = node.style.paddingBottom;
			node.style.paddingBottom = `calc(${ownPadding(node)} + var(--ca-kb-inset, 0px))`;
			return () => {
				node.style.paddingBottom = inline;
			};
		});
	});
	const vv = window.visualViewport;
	const reveal = () => {
		const el = document.activeElement;
		if (el instanceof HTMLElement && node.contains(el)) el.scrollIntoView({ block: "nearest" });
	};
	vv?.addEventListener("resize", reveal);
	node.addEventListener("focusin", reveal);
	return {
		destroy() {
			stop();
			aware.delete(node);
			vv?.removeEventListener("resize", reveal);
			node.removeEventListener("focusin", reveal);
		},
	};
});
