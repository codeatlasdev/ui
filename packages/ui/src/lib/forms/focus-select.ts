/**
 * Selects a field's text on focus from `autofocus`, a script or a label, as Tab does natively. With the caret at the end,
 * the first digit typed would shift into a saved amount (843,56 and a 5 gave 8.435,65, #2533). The caret stays where it
 * is when a press is placing it, and when the window comes back to the field being edited.
 */
export function selectOnFocus() {
	let keepCaret = false;
	return {
		press() {
			keepCaret = true;
		},
		focus(e: FocusEvent) {
			if (!keepCaret) (e.currentTarget as HTMLInputElement).select();
			keepCaret = false;
		},
		blur(e: FocusEvent) {
			keepCaret = document.activeElement === e.currentTarget;
		},
	};
}
