/** The drag of a CSS-only sheet, loaded when one opens: `Dialog` and `Drawer` pay nothing for it until then. */
export const sheetDrag = { load: () => import("./dismiss-drag.js") };

/** Attachment: puts the drag on a panel, down unless `load` brings another way. Without the chunk it closes every other way. */
export function swipeSheet(on: () => boolean, dismiss: () => void, load = sheetDrag.load) {
	// The listeners go with the panel's node, so there is nothing to undo.
	return (panel: HTMLElement) => {
		if (on())
			load().then(
				(m) => m.dismissDrag(panel, on, dismiss),
				() => {}
			);
	};
}
