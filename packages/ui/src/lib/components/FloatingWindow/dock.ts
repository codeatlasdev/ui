// `dock="push"` and `phone="sheet"`: a column that reserves page space, and a modal sheet on a narrow screen.
import { untrack } from "svelte";
import { openLayer } from "../../primitives/layer.js";
import { viewport } from "../../stores/viewport.svelte.js";

type Side = "left" | "right";

/** Too little page left: the window floats instead of pushing. */
const PAGE_MIN = 480;

export const isSheet = (phone: "window" | "sheet", width: number) =>
	phone === "sheet" && width > 0 && width < 600;

export const dockColumn = (
	dock: "snap" | "push",
	docked: Side | null,
	screen: number,
	width: number
): Side | null => (dock === "push" && screen - width >= PAGE_MIN ? docked : null);

export const columnRect = (
	side: Side,
	screen: { width: number; height: number },
	width: number
) => ({ x: side === "left" ? 0 : screen.width - width, y: 0, width, height: screen.height });

/** Sets `--ca-dock-left` / `--ca-dock-right` on the root until the returned function runs. */
export function reserve(side: Side, width: number): () => void {
	const name = `--ca-dock-${side}`;
	document.documentElement.style.setProperty(name, `${width}px`);
	return () => document.documentElement.style.removeProperty(name);
}

/** A modal layer where it is, so its content is never remounted; Back and Escape call `ondismiss`. */
export function asSheet(dialog: HTMLDialogElement, ondismiss: () => void): () => void {
	return untrack(() => {
		viewport.init();
		dialog.close();
		const layer = openLayer(dialog, {
			kind: "modal",
			inPlace: true,
			outside: false,
			initialFocus: "container",
			onDismiss: ondismiss,
		});
		return () => {
			layer.close();
			dialog.open = true;
		};
	});
}
