import { tick } from "svelte";

/** The smallest zoom a card's text is still read at: Fit and the buttons stop here. */
export const MIN_ZOOM = 0.75;
export const clampZoom = (zoom: number) => Math.min(1.5, Math.max(MIN_ZOOM, zoom));

/** The zoom at which `tree`, drawn at 1, would fit in `view`. */
export function fitZoom(view: HTMLElement, tree: HTMLElement): number {
	const style = getComputedStyle(view);
	const pad = 2 * (parseFloat(style.paddingLeft) || 0);
	const height = parseFloat(style.maxHeight) || view.clientHeight;
	return (
		Math.min(1, (view.clientWidth - pad) / tree.scrollWidth, (height - pad) / tree.scrollHeight) ||
		1
	);
}

/** Folds the deepest levels until what is left reads at `MIN_ZOOM`; the rest is panned or searched. */
export async function fitChart(c: {
	view: HTMLElement;
	tree: HTMLElement;
	open: { depth: number; openWhere: (test: (row: { depth: number }) => boolean) => void };
	setZoom: (zoom: number) => void;
}): Promise<void> {
	let needed = 1;
	for (let depth = c.open.depth; depth >= 2; depth--) {
		c.open.openWhere((r) => r.depth < depth);
		c.setZoom(1);
		await tick();
		needed = fitZoom(c.view, c.tree);
		if (needed >= MIN_ZOOM) break;
	}
	c.setZoom(clampZoom(needed));
	await tick();
	centre(c.view);
}

/** A chart wider than its box shows its roots, in the middle. */
export function centre(view: HTMLElement | undefined): void {
	if (view) view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
}
