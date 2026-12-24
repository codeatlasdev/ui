import { untrack } from "svelte";
import { type LayerDismissReason, openLayer } from "../../primitives/index.js";
import { viewport } from "../../stores/viewport.svelte.js";

export interface ModalLayerOptions {
	/** Called for Escape (`cancel`) and, unless `outside` is false, for a click on the scrim. */
	onDismiss(reason: "escape" | "outside"): void;
	/** Dismiss on scrim click. Default true. */
	outside?: boolean;
	/** Where focus lands on open. `'first'` (default) = native (first tabbable), `'container'` = the dialog itself, an element, or `false` to let the caller focus. */
	initial?: "first" | "container" | HTMLElement | false;
	/** Called after the layer is shown and focus is placed (for consumers that focus a field). */
	onOpen?(dialog: HTMLDialogElement): void;
	/** True from the moment the owner's `open` turns false until the dialog unmounts (the exit animation): the layer stops owning Escape and presses. */
	closing?: boolean;
	/** Render in place (no top layer, scroll lock, focus trap or global Escape): see `LayerOptions.inline`. */
	inline?: boolean;
	/** Give the layer a browser-history entry under the overlay-history bridge (Back closes it). Default true. */
	history?: boolean;
}

/**
 * Attachment for a modal overlay whose panel IS a native `<dialog>` (Dialog, Sheet, Drawer, …):
 * the layer engine's `modal` kind bound to the element's lifetime. The options are read through a
 * getter so callbacks always see the latest props.
 *
 *   <dialog class="ca-dialog" {@attach modalLayer(() => ({ onDismiss }))}>…</dialog>
 */
export function modalLayer(options: () => ModalLayerOptions) {
	return (dialog: HTMLElement): (() => void) => {
		if (!(dialog instanceof HTMLDialogElement)) return () => {};
		// Attach-time reads are untracked: the attachment must not re-run (closing the layer and removing
		// the dialog mid-exit) when the owner's reactive state, such as `open` for `closing`, changes.
		const { initial, onOpen, outside, inline, history } = untrack(options);
		// Full-screen and bottom layers size from the visual viewport box (--ca-app-h, --ca-viewport-gap).
		viewport.init();
		// Untracked: moving focus runs other components' `blur` / `focus` handlers on the spot, and a state they read
		// would re-run this attachment, closing the layer it just opened (a tooltip trigger and a dialog, #2849).
		const layer = untrack(() =>
			openLayer(dialog, {
				kind: "modal",
				inline,
				history,
				initialFocus: initial,
				onOpen: () => onOpen?.(dialog),
				outside,
				closing: () => untrack(options).closing === true,
				onDismiss: (reason: LayerDismissReason) =>
					options().onDismiss(reason === "escape" ? "escape" : "outside"),
			})
		);
		// The owner's `open` turned false: the exit animation plays, but the page must answer at once (#732).
		// Turned true again before the exit ended (a fast second press): the same node is modal again (#1789).
		$effect(() => {
			if (options().closing === true) layer.release?.();
			else layer.resume?.();
		});
		return () => layer.close();
	};
}
