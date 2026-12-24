// `dock="push"` and `phone="sheet"`: a column that reserves page space, and a modal sheet on a narrow screen.
import { untrack } from "svelte";
import { openLayer } from "../../primitives/layer.js";
import { viewport } from "../../stores/viewport.svelte.js";
import { follow } from "./pointer.js";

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
) => ({
	x: side === "left" ? railWidth() : screen.width - width,
	y: 0,
	width,
	height: screen.height,
});

/** What an `AppShellLayout` keeps on the left for its rail and panel: a left column starts after it. */
function railWidth(): number {
	const shell = document.querySelector(".ca-shell");
	if (!shell) return 0;
	const probe = shell.appendChild(document.createElement("div"));
	probe.style.cssText = "position:absolute;width:var(--ca-shell-inset-left,0px)";
	const width = probe.offsetWidth || 0;
	probe.remove();
	return width;
}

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

export const onControl = (e: Event) =>
	!!(e.target as Element).closest("button, a, input, select, textarea");

/** The sheet follows a downward drag of its header and closes past a fifth of its height. */
export function swipeDown(e: PointerEvent, sheet: HTMLElement | undefined, close: () => void) {
	if (!sheet) return;
	let by = 0;
	follow(
		e,
		(_, dy) => {
			by = Math.max(0, dy);
			sheet.style.translate = `0 ${by}px`;
		},
		(up) => {
			sheet.style.translate = "";
			if (up.type === "pointerup" && by > sheet.clientHeight / 5) close();
		}
	);
}
