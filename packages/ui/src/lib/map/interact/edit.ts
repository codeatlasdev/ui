// ─── Editing the vertices of a polygon (`MapDraw mode="edit"`) ───────────────
// Pure: no deck.gl, no DOM. The ring is open (the first point is not repeated at the end).

export type P = [number, number];

const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** The middle of every edge of the closed ring; edge `i` runs from vertex `i` to the next. None under three vertices. */
export function midpoints(draft: readonly P[]): P[] {
	if (draft.length < 3) return [];
	return draft.map((p, i) => mid(p, draft[(i + 1) % draft.length] as P));
}

/** `draft` with vertex `i` at `to`. */
export function moveTo(draft: readonly P[], i: number, to: P): P[] {
	return draft.map((p, j) => (j === i ? to : p));
}

/** `draft` with a vertex at the middle of the edge that starts at `i`; `index` is where it landed. */
export function insertAfter(draft: readonly P[], i: number): { draft: P[]; index: number } {
	const at = i + 1;
	const point = mid(draft[i] as P, draft[(i + 1) % draft.length] as P);
	return { draft: [...draft.slice(0, at), point, ...draft.slice(at)], index: at };
}

/** `draft` without vertex `i`, or `null` when that would leave fewer than `min` (3 at least). */
export function removeAt(draft: readonly P[], i: number, min = 3): P[] | null {
	if (draft.length - 1 < Math.max(3, min)) return null;
	return draft.filter((_, j) => j !== i);
}

export interface Handle {
	kind: "vertex" | "mid";
	/** The vertex, or the vertex the edge starts at. */
	index: number;
}

/**
 * The handle under the pointer at `x`, `y` (screen pixels), given the vertices in screen pixels.
 * A vertex wins over the midpoint beside it; the closest one wins among several.
 */
export function hitTest(
	screen: readonly { x: number; y: number }[],
	x: number,
	y: number,
	radius: number
): Handle | null {
	let best: Handle | null = null;
	let bestD = radius;
	const near = (px: number, py: number) => Math.hypot(px - x, py - y);
	screen.forEach((p, i) => {
		const d = near(p.x, p.y);
		if (d <= bestD) {
			best = { kind: "vertex", index: i };
			bestD = d;
		}
	});
	if (best || screen.length < 3) return best;
	screen.forEach((p, i) => {
		const q = screen[(i + 1) % screen.length] as { x: number; y: number };
		const d = near((p.x + q.x) / 2, (p.y + q.y) / 2);
		if (d <= bestD) {
			best = { kind: "mid", index: i };
			bestD = d;
		}
	});
	return best;
}
