interface Side {
	node: HTMLElement;
	options: { axis?: "x" | "y"; edge?: number; disabled?: boolean };
}

/**
 * The board a pointer is beside: a finger held at the screen's edge scrolls it and is past it by then (#2884). `x` is a
 * place inside the board, clear of the next column that shows at its edge.
 */
export function beside(boards: Iterable<Side>, x: number, y: number, edge: number) {
	for (const { node, options } of boards) {
		if (options.axis === "y" || options.disabled) continue;
		const r = node.getBoundingClientRect();
		const zone = options.edge ?? edge;
		const past = Math.max(r.left - x, x - r.right);
		if (y < r.top || y > r.bottom || past <= 0 || past > zone) continue;
		return { node, x: x < r.left ? r.left + zone : r.right - zone };
	}
	return;
}
