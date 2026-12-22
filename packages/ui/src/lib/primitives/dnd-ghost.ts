// What a drag draws: the clone that follows the pointer and the insertion line.

export function makeIndicator(): HTMLElement {
	const el = document.createElement("div");
	el.className = "ca-dnd-indicator";
	el.setAttribute("aria-hidden", "true");
	el.hidden = true;
	return el;
}

export function createOverlay(item: HTMLElement, rect: DOMRect, root = document.body): HTMLElement {
	const clone = item.cloneNode(true) as HTMLElement;
	clone.removeAttribute("id");
	for (const el of clone.querySelectorAll("[id]")) el.removeAttribute("id");
	clone.removeAttribute("data-dnd-item");
	clone.setAttribute("aria-hidden", "true");
	clone.removeAttribute("tabindex");
	clone.classList.add("ca-dnd-overlay");
	clone.style.width = `${rect.width}px`;
	clone.style.height = `${rect.height}px`;
	root.append(clone);
	return clone;
}
