/** The drag of a CSS-only sheet, loaded when one opens: `Dialog` and `Drawer` pay nothing for it until then. */
export const sheetDrag = { load: () => import("./dismiss-drag.js") };

/** Attachment: puts the drag on a panel that is a sheet on phones. Without the chunk it closes every other way. */
export function swipeSheet(on: () => boolean, dismiss: () => void) {
	// The listeners go with the panel's node, so there is nothing to undo.
	return (panel: HTMLElement) => {
		if (on())
			sheetDrag.load().then(
				(m) => m.dismissDrag(panel, on, dismiss),
				() => {}
			);
	};
}
