// Development only (#3078): the toast store loads this with the first toast. It warns when one waits under a modal
// with no host above it, whether the toast or the dialog came first.
import { topModal } from "../primitives/layer.js";
import { devWarn } from "../utils/dev-warn.js";
import { toast } from "./toast.svelte.js";

/** After the frame's attachments ran: has the topmost modal nothing that shows the queue? */
function check() {
	setTimeout(() => {
		const modal = topModal();
		if (!modal || !toast.items.length || modal.querySelector("[data-ca-over], .ca-toaster")) return;
		devWarn(
			"toast-under-modal",
			"toast.items has a toast while a modal is open, and no host is above it: it is dimmed and cannot be pressed. Use <Toaster>, or put {@attach overModal} (@codeatlasdev/ui/actions) on the element that draws toast.items."
		);
	});
}

document.addEventListener("layerchange", check);
$effect.root(() => {
	$effect(() => {
		if (toast.items.length) check();
	});
});
