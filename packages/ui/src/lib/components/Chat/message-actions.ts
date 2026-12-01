import type { Attachment } from "svelte/attachments";
import { longpress } from "../../actions/longpress.js";

/**
 * Reveals a message's `actions` slot on touch: holding the message (a long press that a scroll or a drag
 * cancels, see `longpress`) sets `data-actions-open` on it; a press elsewhere, Escape or focus leaving
 * closes it again. Hover and keyboard focus reveal the slot through CSS alone.
 */
export const revealActions: Attachment<HTMLElement> = (node) => {
	const press = longpress(node, {});
	const open = () => {
		node.setAttribute("data-actions-open", "");
		document.addEventListener("pointerdown", away, true);
	};
	const close = () => {
		node.removeAttribute("data-actions-open");
		document.removeEventListener("pointerdown", away, true);
	};
	const away = (e: PointerEvent) => {
		if (!node.contains(e.target as Node)) close();
	};
	const key = (e: KeyboardEvent) => {
		if (e.key === "Escape" && node.hasAttribute("data-actions-open")) close();
	};
	const out = (e: FocusEvent) => {
		if (!node.contains(e.relatedTarget as Node | null)) close();
	};
	node.addEventListener("longpress", open);
	node.addEventListener("keydown", key);
	node.addEventListener("focusout", out);
	return () => {
		press?.destroy?.();
		node.removeEventListener("longpress", open);
		node.removeEventListener("keydown", key);
		node.removeEventListener("focusout", out);
		close();
	};
};
