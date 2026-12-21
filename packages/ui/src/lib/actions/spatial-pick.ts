/** The geometry of `spatialNav`: which box an arrow lands on. */

export type SpatialDirection = "left" | "right" | "up" | "down";

export interface SpatialBox {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

type Axis = {
	near: keyof SpatialBox;
	far: keyof SpatialBox;
	cNear: keyof SpatialBox;
	cFar: keyof SpatialBox;
	sign: 1 | -1;
};
const AXES: Record<SpatialDirection, Axis> = {
	right: { near: "left", far: "right", cNear: "top", cFar: "bottom", sign: 1 },
	left: { near: "right", far: "left", cNear: "top", cFar: "bottom", sign: -1 },
	down: { near: "top", far: "bottom", cNear: "left", cFar: "right", sign: 1 },
	up: { near: "bottom", far: "top", cNear: "left", cFar: "right", sign: -1 },
};

/**
 * The index in `boxes` of the element a remote's arrow lands on from `from`, or -1. A candidate must
 * lie on that side (its centre and its far edge beyond the origin's). One that shares rows (or
 * columns) with the origin always wins over one that does not, the nearest of them first; without
 * any, the nearest diagonal counts the sideways miss twice.
 */
export function pickNeighbor(
	from: SpatialBox,
	boxes: readonly SpatialBox[],
	dir: SpatialDirection
): number {
	const a = AXES[dir];
	const mid = (b: SpatialBox, k: "left" | "top", e: "right" | "bottom") => (b[k] + b[e]) / 2;
	const axisMid = (b: SpatialBox) =>
		dir === "left" || dir === "right" ? mid(b, "left", "right") : mid(b, "top", "bottom");
	let best = -1;
	let bestScore = Number.POSITIVE_INFINITY;
	for (const [i, b] of boxes.entries()) {
		const beyond =
			a.sign * (axisMid(b) - axisMid(from)) > 0 && a.sign * (b[a.far] - from[a.far]) > 0;
		if (!beyond) continue;
		const along = Math.max(0, a.sign * (b[a.near] - from[a.far]));
		const across = Math.max(0, b[a.cNear] - from[a.cFar], from[a.cNear] - b[a.cFar]);
		const score = across === 0 ? along : 1e6 + along + 2 * across;
		if (score < bestScore) {
			bestScore = score;
			best = i;
		}
	}
	return best;
}
