import { viewport } from "../stores/viewport.svelte.js";
import { attachable } from "./attachable.js";
import { revealField } from "./hold-field.js";

/** The elements that pad for the keyboard now: one inside another leaves it to the outer one (#2224). */
const aware = new WeakSet<Element>();

/** Whether an ancestor in the same layer already pads. A `<dialog>` or a popover sits in a layer of its own. */
function isNested(node: Element): boolean {
	let el: Element | null = node;
	while (el && !el.matches("dialog,[popover]")) {
		el = el.parentElement;
		if (el && aware.has(el)) return true;
	}
	return false;
}

type Room = (node: HTMLElement) => string | undefined;

/** The bottom padding the stylesheet gives, less the home indicator: an open keyboard covers it. */
function ownPadding(node: HTMLElement): string {
	node.style.setProperty("--ca-safe-bottom", "0px");
	const own = getComputedStyle(node).paddingBottom || "0px";
	node.style.removeProperty("--ca-safe-bottom");
	return own;
}

/**
 * The part of `keyboardAware` for a bar of buttons: while the on-screen keyboard is open, adds `--ca-kb-inset` to the
 * element's own bottom padding, and scrolls the focused control inside it back into view. Inside another element that
 * does it, it adds nothing. Starts the viewport store if nobody did. `room` says how much to add instead of all of it.
 */
export const padForKeyboard = /* @__PURE__ */ attachable<HTMLElement, Room | undefined>(
	(node, room) => {
		viewport.init();
		aware.add(node);
		const stop = $effect.root(() => {
			$effect(() => {
				if (!viewport.keyboardOpen || isNested(node)) return;
				const inline = node.style.paddingBottom;
				node.style.paddingBottom = `calc(${ownPadding(node)} + ${room?.(node) ?? "var(--ca-kb-inset, 0px)"})`;
				return () => {
					node.style.paddingBottom = inline;
				};
			});
		});
		const events = new AbortController();
		revealField(node, events.signal);
		return {
			destroy() {
				stop();
				aware.delete(node);
				events.abort();
			},
		};
	}
);
