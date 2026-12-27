import { topModal } from "./layer.js";

/**
 * Keeps an element of the page usable while a modal is open (#2680). `showModal()` paints over everything outside the
 * dialog and makes it inert, whatever its z-index: a toast raised from a dialog was under the scrim and its Undo could
 * not be pressed. The element moves into the topmost modal, in the top layer (`popover="manual"`), and goes back to
 * where its owner declared it when the last one closes. It is not a layer of the stack: it takes no Escape, and a press
 * on it is a press inside the dialog, so it closes nothing.
 *
 * Its CSS has to undo what the browser gives a `[popover]` (`inset`, border, padding, background).
 */
export function overModal(node: HTMLElement): () => void {
	let home: Comment | undefined;
	const goHome = () => {
		if (!home) return;
		node.removeAttribute("popover");
		home.replaceWith(node);
		home = undefined;
	};
	const sync = () => {
		const modal = topModal();
		if (!modal) return goHome();
		if (modal.contains(node)) return;
		if (!home) {
			home = document.createComment("ca-over-modal");
			node.before(home);
		}
		modal.append(node);
		node.popover = "manual";
		if (node.isConnected && !node.matches(":popover-open")) node.showPopover?.();
	};
	sync();
	document.addEventListener("layerchange", sync);
	return () => {
		document.removeEventListener("layerchange", sync);
		// The owner is removing it: out of the dialog, with its marker.
		if (!home) return;
		home.remove();
		node.remove();
	};
}
