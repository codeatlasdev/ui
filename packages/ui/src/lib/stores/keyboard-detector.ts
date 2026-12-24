/** A viewport this much shorter is a keyboard; less is browser chrome. */
const KEYBOARD_MIN = 120;

/** Input types that never open a keyboard. */
const NO_KEYS = /^(button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/;

/** Whether focus on it opens a keyboard. */
export function takesKeys(el = document.activeElement as Element | null): boolean {
	if (el instanceof HTMLInputElement) return !el.readOnly && !NO_KEYS.test(el.type);
	if (el instanceof HTMLTextAreaElement) return !el.readOnly;
	return el instanceof HTMLElement && el.isContentEditable;
}

/**
 * Whether a keyboard is open, fed the layout and visual viewport heights. iOS shrinks only the visual one.
 * With `interactive-widget=resizes-content` (Android) both shrink, so: a focused field on a touch screen and
 * the layout viewport short of the tallest it has been at this width (a rotation starts over).
 */
export function keyboardDetector(html: HTMLElement): (layout: number, visual: number) => boolean {
	let width = 0;
	let tallest = 0;
	return (layout, visual) => {
		if (html.clientWidth !== width) {
			width = html.clientWidth;
			tallest = 0;
		}
		tallest = Math.max(tallest, layout);
		// The shrink, not the gap: once iOS pans to the keyboard edge the gap is 0.
		if (layout - visual >= KEYBOARD_MIN) return true;
		// A desktop window made shorter while typing is not a keyboard.
		return (
			tallest - layout >= KEYBOARD_MIN && takesKeys() && matchMedia("(pointer: coarse)").matches
		);
	};
}
