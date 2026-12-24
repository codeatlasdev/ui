/**
 * Scrolls a horizontal strip just enough to bring `el` fully into view, leaving the strip's own
 * `scroll-padding-inline` (the fade gutter) clear on that side. Moves only the strip, never an ancestor or
 * the window (unlike `scrollIntoView`), and never moves focus. Shared by `TabsList` and `ScrollRow`.
 */
export function revealInStrip(strip?: HTMLElement | null, el?: HTMLElement | null): void {
	if (!strip || !el) return;
	const box = strip.getBoundingClientRect();
	const rect = el.getBoundingClientRect();
	const pad = parseFloat(getComputedStyle(strip).scrollPaddingInline) || 0;
	if (rect.left < box.left + pad) strip.scrollLeft += rect.left - box.left - pad;
	else if (rect.right > box.right - pad) strip.scrollLeft += rect.right - box.right + pad;
}
