export type PageItem = { type: "page"; value: number } | { type: "ellipsis"; key: string };

/**
 * First and last page always show; the window around the current page grows near the edges
 * so the number of slots stays constant; gaps collapse to an ellipsis.
 */
export function pageItems(page: number, total: number, siblings: number): PageItem[] {
	const show = new Set([1, total]);
	const first = 3 + siblings;
	const last = total - 2 - siblings;
	let from = Math.max(page - siblings, 2);
	let to = Math.min(page + siblings, total);
	if (first > last) [from, to] = [2, total - 1];
	else if (page < first) [from, to] = [2, Math.min(first, total)];
	else if (page > last) [from, to] = [Math.max(last, 2), total - 1];
	for (let i = from; i <= to; i++) show.add(i);

	const items: PageItem[] = [];
	let previous = 0;
	for (const value of [...show].sort((a, b) => a - b)) {
		if (value - previous > 1) items.push({ type: "ellipsis", key: `ellipsis-${value}` });
		items.push({ type: "page", value });
		previous = value;
	}
	return items;
}
