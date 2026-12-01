// Shared by every motion action: resolve a duration or easing token the way the browser would, and
// decide whether anything may move at all.

/** A CSS time expression (a `--ca-duration-*` token, a `calc()` of them) resolved to milliseconds. */
export function ms(node: HTMLElement, expr: string): number {
	const style = node.style;
	const prev = style.transitionDuration;
	style.transitionDuration = expr;
	const first = getComputedStyle(node).transitionDuration.split(",")[0]?.trim() ?? "0s";
	style.transitionDuration = prev;
	return first.endsWith("ms") ? Number.parseFloat(first) : Number.parseFloat(first) * 1000;
}

/** An easing token (`var(--ca-ease-decelerate)`) resolved to a value `Element.animate` accepts. */
export function easing(node: HTMLElement, expr: string): string {
	const style = node.style;
	const prev = style.transitionTimingFunction;
	style.transitionTimingFunction = expr;
	const resolved = getComputedStyle(node)
		.transitionTimingFunction.split(/,(?![^(]*\))/)[0]
		?.trim();
	style.transitionTimingFunction = prev;
	return resolved || "ease";
}

/** False under `prefers-reduced-motion: reduce` or a theme that zeroes `--ca-motion-scale`. */
export const canMove = (node: HTMLElement) =>
	!matchMedia("(prefers-reduced-motion: reduce)").matches &&
	ms(node, "var(--ca-duration-fast)") > 0;
