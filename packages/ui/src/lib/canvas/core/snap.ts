import type { Rect } from "./types.js";

/** A guide line to draw: `axis: "x"` is a vertical line at `at`, spanning `from` to `to` in y. */
export interface Guide {
	axis: "x" | "y";
	at: number;
	from: number;
	to: number;
}

export function snapGrid(v: number, grid: number): number {
	return grid > 0 ? Math.round(v / grid) * grid : v;
}

const stops = (lo: number, size: number) => [lo, lo + size / 2, lo + size];

function snapAxis(m: Rect, others: readonly Rect[], threshold: number, axis: "x" | "y") {
	const lo = axis === "x" ? m.x : m.y;
	const size = axis === "x" ? m.width : m.height;
	let delta = 0;
	let best = threshold + 1;
	for (const o of others) {
		const olo = axis === "x" ? o.x : o.y;
		const osize = axis === "x" ? o.width : o.height;
		for (const target of stops(olo, osize))
			for (const own of stops(lo, size)) {
				const diff = target - own;
				if (Math.abs(diff) < best) {
					best = Math.abs(diff);
					delta = diff;
				}
			}
	}
	return best <= threshold ? delta : undefined;
}

/**
 * How far to move `moving` so an edge or the centre lines up with one of `others`, per axis, within
 * `threshold` (world units), plus the guides to draw once it has moved.
 */
export function snapRect(
	moving: Rect,
	others: readonly Rect[],
	threshold: number
): { dx: number; dy: number; guides: Guide[] } {
	const dx = snapAxis(moving, others, threshold, "x");
	const dy = snapAxis(moving, others, threshold, "y");
	const at: Rect = { ...moving, x: moving.x + (dx ?? 0), y: moving.y + (dy ?? 0) };
	const guides: Guide[] = [];
	for (const axis of ["x", "y"] as const) {
		if ((axis === "x" ? dx : dy) === undefined) continue;
		const cross = axis === "x" ? "y" : "x";
		const crossSize = axis === "x" ? "height" : "width";
		const own = stops(axis === "x" ? at.x : at.y, axis === "x" ? at.width : at.height);
		for (const o of others) {
			const hit = stops(axis === "x" ? o.x : o.y, axis === "x" ? o.width : o.height).find((t) =>
				own.some((s) => Math.abs(s - t) < 1e-9)
			);
			if (hit === undefined) continue;
			guides.push({
				axis,
				at: hit,
				from: Math.min(at[cross], o[cross]),
				to: Math.max(at[cross] + at[crossSize], o[cross] + o[crossSize]),
			});
		}
	}
	return { dx: dx ?? 0, dy: dy ?? 0, guides };
}
