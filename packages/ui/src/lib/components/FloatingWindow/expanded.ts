import { untrack } from "svelte";
import { openLayer } from "../../primitives/layer.js";

/**
 * Turns a `FloatingWindow`'s `<dialog>` into a modal layer where it is (its content is never remounted), and on
 * cleanup back into the plain open one, with focus on the control that had it.
 */
export function expand(dialog: HTMLDialogElement, ondismiss: () => void): () => void {
	return untrack(() => {
		const focused = document.activeElement as HTMLElement | null;
		// `showModal()` refuses a dialog that is already open.
		dialog.close();
		const layer = openLayer(dialog, {
			kind: "modal",
			inPlace: true,
			outside: false,
			initialFocus: "container",
			restoreFocus: false,
			onDismiss: ondismiss,
		});
		return () => {
			layer.close();
			dialog.open = true;
			focused?.focus({ preventScroll: true });
		};
	});
}
