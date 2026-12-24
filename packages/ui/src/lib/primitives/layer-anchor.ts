import { type Align, float, type Side } from "./floating.js";
import type { LayerOptions } from "./layer.js";

// ─── Anchoring a top-layer element: CSS anchor positioning, else floating-ui ──
// `openLayer` owns the stack; this owns where an anchored layer sits. The in-place path is `layer-anchor-inline.ts`.

/** CSS anchor positioning in the engine that is running (`position-area` is the part we rely on). */
export function supportsAnchor() {
	return (
		typeof CSS !== "undefined" &&
		CSS.supports("position-area: bottom") &&
		CSS.supports("anchor-name: --a")
	);
}

let anchorSeq = 0;

/** `position-area` for a side + alignment, matching floating-ui's `side-align` placement. */
function areaFor(side: Side, align: Align) {
	const span =
		side === "top" || side === "bottom" ? ["span-right", "span-left"] : ["span-bottom", "span-top"];
	return align === "center" ? side : `${side} ${align === "start" ? span[0] : span[1]}`;
}

/**
 * What the browser tries when the layer does not fit: the other side, the other alignment, both. The first one that fits
 * whole wins, so one list serves every side; with the side alone, a corner of the screen had no try that fits.
 */
const TRIES = "flip-block, flip-inline, flip-block flip-inline";

export const OPPOSITE: Record<Side, Side> = {
	top: "bottom",
	bottom: "top",
	left: "right",
	right: "left",
};

/** Which side of the anchor the layer ended up on, read from geometry (CSS fallbacks flip silently). */
function resolvedSide(anchor: DOMRect, layer: DOMRect, wanted: Side): Side {
	const above = layer.bottom <= anchor.top + 1;
	const below = layer.top >= anchor.bottom - 1;
	const left = layer.right <= anchor.left + 1;
	const right = layer.left >= anchor.right - 1;
	if (wanted === "top" || wanted === "bottom") return above ? "top" : below ? "bottom" : wanted;
	return left ? "left" : right ? "right" : wanted;
}

export interface Placement {
	update(): void;
	stop(): void;
}

/** Calls `sync` when the anchor or the layer resizes, or the page scrolls or resizes; returns the undo. */
export function follow(anchor: HTMLElement, node: HTMLElement, sync: () => void): () => void {
	const ro = new ResizeObserver(sync);
	for (const el of [anchor, node]) ro.observe(el);
	const on = (listen: typeof removeEventListener) => {
		listen("scroll", sync, true);
		listen("resize", sync);
	};
	on(addEventListener);
	return () => {
		ro.disconnect();
		on(removeEventListener);
	};
}

/** Anchors with CSS (`anchor-name` / `position-area` / `position-try-fallbacks`) and mirrors the resolved side onto `data-side`. */
export function anchorWithCss(node: HTMLElement, anchor: HTMLElement, o: LayerOptions): Placement {
	const { side = "bottom", align = "start", sideOffset = 0, flip = true, sameWidth = false } = o;
	const name = `--ca-anchor-${++anchorSeq}`;
	const prevAnchorName = anchor.style.getPropertyValue("anchor-name");
	anchor.style.setProperty("anchor-name", name);

	node.style.setProperty("position-anchor", name);
	node.style.setProperty("position-area", areaFor(side, align));
	node.style.setProperty("inset", "auto");
	node.style.setProperty(`margin-${OPPOSITE[side]}`, `${sideOffset}px`);
	node.style.setProperty("position-try-fallbacks", flip ? TRIES : "none");
	node.style.setProperty("--ca-anchor-width", `${anchor.getBoundingClientRect().width}px`);
	if (sameWidth) node.style.setProperty("width", "var(--ca-anchor-width)");

	let frame = 0;
	const sync = () => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => {
			const a = anchor.getBoundingClientRect();
			node.style.setProperty("--ca-anchor-width", `${a.width}px`);
			node.dataset.side = resolvedSide(a, node.getBoundingClientRect(), side);
			node.dataset.align = align;
		});
	};
	sync();
	const unfollow = follow(anchor, node, sync);

	return {
		update: sync,
		stop() {
			cancelAnimationFrame(frame);
			unfollow();
			// An empty value removes it.
			anchor.style.setProperty("anchor-name", prevAnchorName);
			for (const p of [
				"position-anchor",
				"position-area",
				"inset",
				"margin",
				`margin-${OPPOSITE[side]}`,
				"position-try-fallbacks",
				"width",
			])
				node.style.removeProperty(p);
		},
	};
}

/** floating-ui path. The element is a `fixed` top-layer box, so `float()` positions it from the viewport origin. */
export function anchorWithJs(node: HTMLElement, anchor: HTMLElement, o: LayerOptions): Placement {
	const handle = float(anchor, node, o);
	return {
		update: handle.update,
		stop() {
			handle();
			for (const p of ["position", "inset", "margin", "translate", "width"])
				node.style.removeProperty(p);
		},
	};
}
