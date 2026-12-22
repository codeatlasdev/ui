import type { LayerOptions } from "./layer.js";

/** A press / focus target belongs to the layer, its anchor, or an explicit exclusion. */
export function isInside(node: HTMLElement, opts: LayerOptions, target: EventTarget | null) {
	if (!(target instanceof Node)) return false;
	return (
		node.contains(target) ||
		!!opts.anchor?.contains(target) ||
		(opts.exclude?.() ?? []).some((x) => x.contains(target))
	);
}

/** Pointer coordinates outside the dialog box = a press on `::backdrop` (dispatched to the dialog itself). */
export function onScrim(dialog: HTMLElement, e: MouseEvent) {
	if (e.target !== dialog) return false;
	const r = dialog.getBoundingClientRect();
	return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}
