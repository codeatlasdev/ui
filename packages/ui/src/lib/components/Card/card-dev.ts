// The dev-only checks of `Card`: devWarn is a no-op in production builds.
import { devWarn } from "../../utils/dev-warn.js";

/** A card inside another card: two frames rarely help. */
export function checkNested(el: HTMLElement): void {
	if (el.parentElement?.closest(".ca-card"))
		devWarn(
			"nested-surface",
			'<Card> inside another <Card> (nested-surface): the inner card takes a concentric radius, but two frames rarely help. Use a plain section, a Divider or `variant="outlined"` content inside one card.'
		);
}

/** A padded wrapper inside the padded card doubles the space (20px + 20px): the real computed padding, checked once. */
export function checkDoublePadding(el: HTMLElement, unpadded: boolean): void {
	if (unpadded) return;
	const child = el.querySelector(":scope > :not(.ca-card__header):not(.ca-liquid-glass)");
	// The padding of a list is the room of its numbers or bullets, not a wrapper's.
	if (!child || child.matches("ol, ul")) return;
	const cs = getComputedStyle(child);
	if (parseFloat(cs.paddingInlineStart) > 0 || parseFloat(cs.paddingBlockStart) > 0)
		devWarn(
			"card-double-padding",
			'<Card> content is already padded (--ca-card-padding), and its first child adds its own padding on top. Remove the wrapper padding, or use `flush` / `padding="none"` when you bring your own layout.'
		);
}

/** A card with `onclick` is a button: a control inside it cannot be reached on its own. */
export function checkButtonCard(el: HTMLElement): void {
	if (el.querySelector("a[href], button, input, select, textarea, [tabindex]"))
		devWarn(
			"card-button-controls",
			"<Card onclick> is a button, and it holds a control of its own. Keep controls out of it: drop `onclick` and give the card a button or a link instead."
		);
}
