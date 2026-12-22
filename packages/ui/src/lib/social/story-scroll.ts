/** Marks a story's content that is taller than the stage: it scrolls by touch and takes keyboard focus. */
export function storyScroll(node: HTMLElement) {
	const observer = new ResizeObserver(() => {
		const over = node.scrollHeight > node.clientHeight;
		node.toggleAttribute("data-scroll", over);
		if (over) node.tabIndex = 0;
		else node.removeAttribute("tabindex");
	});
	observer.observe(node);
	if (node.firstElementChild) observer.observe(node.firstElementChild);
	return () => observer.disconnect();
}
