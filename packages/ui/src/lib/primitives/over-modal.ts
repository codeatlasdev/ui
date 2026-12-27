import { topModal } from "./layer.js";

/**
 * Keeps a notice host of the page usable while a modal is open (#2680, #3078): `{@attach overModal}` on the element
 * that draws `toast.items`, or any card that must stay pressable. `showModal()` paints over everything outside the
 * dialog and makes it inert, whatever its z-index. The element moves into the topmost kit modal, in the top layer
 * (`popover="manual"`), and goes back where its owner declared it when the last one closes. It takes no Escape, and a
 * press on it is a press inside the dialog, so it closes nothing. The element positions itself (`position: fixed`)
 * and undoes the box the browser gives a `[popover]`: `inset`, margin, border, padding, background.
 */
export function overModal(node: HTMLElement): () => void {
	let home: Comment | undefined;
	node.dataset.caOver = "";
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
			home = document.createComment("over");
			node.before(home);
		}
		modal.append(node);
		node.popover = "manual";
		// A DOM with no popover API (happy-dom) has no top layer to enter (#2952).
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
