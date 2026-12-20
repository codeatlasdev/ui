const TEXT_INPUT =
	/^(text|search|email|url|tel|password|number|date|datetime-local|month|time|week)$/;

/**
 * The key goes to a field the user is typing in: a text-like input, a textarea, a select or editable content.
 * A shortcut, a scan or Escape-to-leave must let it through (a search clears itself on Escape). A checkbox,
 * a radio or a button is not typing: its keys stay free.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	if (target.isContentEditable || target.getAttribute("contenteditable") === "true") return true;
	if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
	return target instanceof HTMLInputElement && TEXT_INPUT.test(target.type);
}

/**
 * The key belongs to a form control or editable content, whatever its kind: a radio and a slider use the arrows,
 * a checkbox uses Space. Wider than `isTypingTarget`, for keys a control navigates with (the canvas, #1988);
 * a character shortcut uses `isTypingTarget`.
 */
export function controlOwnsKey(target: EventTarget | null): boolean {
	return (
		target instanceof Element &&
		target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']") !==
			null
	);
}
