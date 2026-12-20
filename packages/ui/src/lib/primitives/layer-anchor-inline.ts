import type { Side } from "./floating.js";
import { follow, OPPOSITE, type Placement } from "./layer-anchor.js";
import type { LayerOptions } from "./layer.js";

/**
 * Anchors an in-place (non-top-layer) element. It is `position: absolute` in its container, so the
 * position is the anchor's box relative to the node's offset parent, recomputed on resize/scroll.
 * Flipping and shifting stay inside the container, not the viewport.
 */
export function anchorInline(node: HTMLElement, anchor: HTMLElement, o: LayerOptions): Placement {
	const { side = "bottom", align = "start", sideOffset = 0, flip = true, sameWidth = false } = o;
	node.style.setProperty("position", "absolute");
	node.style.setProperty("inset", "0 auto auto 0");
	node.style.setProperty("margin", "0");
	let frame = 0;
	const place = () => {
		const host = node.offsetParent instanceof HTMLElement ? node.offsetParent : document.body;
		const h = host.getBoundingClientRect();
		const a = anchor.getBoundingClientRect();
		const n = node.getBoundingClientRect();
		const room = {
			top: a.top - h.top,
			bottom: h.bottom - a.bottom,
			left: a.left - h.left,
			right: h.right - a.right,
		};
		const need = side === "top" || side === "bottom" ? n.height : n.width;
		const wanted = room[side] - sideOffset;
		const resolved: Side =
			flip && wanted < need && room[OPPOSITE[side]] > room[side] ? OPPOSITE[side] : side;
		const vertical = resolved === "top" || resolved === "bottom";
		let x: number;
		let y: number;
		if (vertical) {
			y =
				resolved === "bottom"
					? a.bottom - h.top + sideOffset
					: a.top - h.top - n.height - sideOffset;
			x =
				align === "start"
					? a.left - h.left
					: align === "end"
						? a.right - h.left - n.width
						: a.left - h.left + (a.width - n.width) / 2;
		} else {
			x =
				resolved === "right"
					? a.right - h.left + sideOffset
					: a.left - h.left - n.width - sideOffset;
			y =
				align === "start"
					? a.top - h.top
					: align === "end"
						? a.bottom - h.top - n.height
						: a.top - h.top + (a.height - n.height) / 2;
		}
		const maxX = Math.max(0, h.width - n.width);
		const maxY = Math.max(0, h.height - n.height);
		node.style.setProperty(
			"translate",
			`${Math.round(Math.min(Math.max(x, 0), maxX))}px ${Math.round(Math.min(Math.max(y, 0), maxY))}px`
		);
		node.style.setProperty("--ca-anchor-width", `${a.width}px`);
		if (sameWidth) node.style.setProperty("width", "var(--ca-anchor-width)");
		node.dataset.side = resolved;
		node.dataset.align = align;
	};
	const sync = () => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(place);
	};
	place();
	const unfollow = follow(anchor, node, sync);
	return {
		update: sync,
		stop() {
			cancelAnimationFrame(frame);
			unfollow();
			for (const p of ["position", "inset", "margin", "translate", "width", "--ca-anchor-width"])
				node.style.removeProperty(p);
		},
	};
}
