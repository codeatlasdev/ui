import { gestures } from "../i18n/groups/gestures.js";
import { getGroup, locale } from "../i18n/state.svelte.js";
import { toast } from "../stores/toast.svelte.js";

export interface UndoableOptions {
	/** How long Undo stays on screen, in ms. Default 5000. */
	duration?: number;
	/** The button label. Default "Undo" in the active locale. */
	label?: string;
}

/**
 * The toast that follows a destructive action (an archive by swipe, a delete): `message` and one Undo button
 * for `duration` ms. Undo runs `onUndo` and dismisses the toast; the action itself is already done, so
 * `onUndo` puts it back. Returns the toast id.
 * @example `undoable("Notice archived", () => restore(id))`
 */
export function undoable(message: string, onUndo: () => void, opts: UndoableOptions = {}): string {
	const label = opts.label ?? getGroup(gestures, locale.value).undo;
	return toast.show(message, {
		duration: opts.duration ?? 5000,
		action: { label, onClick: onUndo },
	});
}
