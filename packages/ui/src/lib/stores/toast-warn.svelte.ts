// Development only (#3078): the toast store loads this with the first toast. A toast born while a modal is open
// belongs above it, and warns when nothing in the modal shows it. One that was there first stays below, rightly.
import { topModal } from "../primitives/layer.js";
import { devWarn } from "../utils/dev-warn.js";
import { toast } from "./toast.svelte.js";

/** The toasts each modal found on screen. An update by id or a repeat is a new object: born again. */
const older = new WeakMap<Element, WeakSet<object>>();

/** After the frame's attachments ran: has the topmost modal nothing that shows a toast born in it? */
function check() {
	setTimeout(() => {
		const modal = topModal();
		if (!modal || modal.querySelector(".ca-toaster")) return;
		if (toast.items.every((t) => older.get(modal)?.has(t))) return;
		devWarn(
			"toast-under-modal",
			"a toast was raised while a modal is open and is under an open dialog: dimmed, and it cannot be pressed. Draw the queue with <Toaster>."
		);
	});
}

document.addEventListener("layerchange", () => {
	const modal = topModal();
	if (modal && !older.has(modal)) older.set(modal, new WeakSet(toast.items));
	check();
});
$effect.root(() => {
	$effect(() => {
		if (toast.items.length) check();
	});
});
