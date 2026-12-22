/**
 * The click that ends a drag released over its own item must not activate it (open a card, follow its link).
 * It comes right after the pointer is lifted, however long the drag took.
 */
export function swallowDropClick(item: HTMLElement, pointerId: number): void {
	const swallow = (e: Event) => {
		e.stopPropagation();
		e.preventDefault();
	};
	const release = (e: PointerEvent) => {
		if (e.pointerId !== pointerId) return;
		document.removeEventListener("pointerup", release);
		document.removeEventListener("pointercancel", release);
		setTimeout(() => item.removeEventListener("click", swallow, true));
	};
	item.addEventListener("click", swallow, true);
	document.addEventListener("pointerup", release);
	document.addEventListener("pointercancel", release);
}
