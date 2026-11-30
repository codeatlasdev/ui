/** Brings `el` into view (every scroll container up the tree, a Dialog body included) and focuses it. */
export function focusField(el: HTMLElement): void {
	const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
	el.scrollIntoView({
		block: "center",
		inline: "nearest",
		behavior: reduce ? "instant" : "smooth",
	});
	el.focus({ preventScroll: true });
}

/**
 * Scrolls to and focuses the first invalid control inside `root`, in document order: a field the
 * library marks (`aria-invalid="true"`, set by `TextField`, `Select`, `Combobox`… when they have an
 * `error`) or one the browser marks (`:invalid`, from `required`, `pattern`…). Call it when a submit
 * fails, so a required field far down a long form never blocks the save in silence (#835). Smooth
 * scroll unless the user asked for reduced motion. Returns the field, or `null` when all are valid.
 */
export function focusInvalid(root: ParentNode = document): HTMLElement | null {
	const el = root.querySelector<HTMLElement>(
		'[aria-invalid="true"], :is(input, select, textarea):invalid'
	);
	if (el) focusField(el);
	return el;
}
