import { focusables } from "../../primitives/focus.js";

const TYPING = "input, textarea, select, [contenteditable]";

/**
 * ArrowUp / ArrowDown / Home / End move between the rows of the panel, one stop per radio group (its other radios are
 * out of the Tab order). Captured, so a radio group keeps only ArrowLeft / ArrowRight. Returns whether it moved.
 */
export function moveRow(e: KeyboardEvent, panel: HTMLElement): boolean {
	const step = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity }[e.key];
	const target = e.target as HTMLElement;
	if (step === undefined || e.altKey || e.metaKey || e.ctrlKey || target.matches(TYPING))
		return false;
	const stops = focusables(panel);
	if (!stops.length) return false;
	const at = stops.indexOf(target);
	// From the panel itself (or the header that is no link): down is the first, up the last.
	const next = Number.isFinite(step)
		? at < 0
			? step > 0
				? 0
				: stops.length - 1
			: (at + step + stops.length) % stops.length
		: step < 0
			? 0
			: stops.length - 1;
	e.preventDefault();
	e.stopPropagation();
	stops[next].focus();
	return true;
}
