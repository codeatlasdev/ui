import type { Rect } from "./types.js";

export type Direction = "up" | "down" | "left" | "right";
interface Candidate {
	id: string;
	rect: Rect;
}

const centre = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

/**
 * The node to reach with an arrow key: the nearest centre inside the 90° cone of that direction.
 * The sideways offset weighs double, so a node in line wins over a nearer one off to the side.
 */
export function nearestInDirection(
	from: Rect,
	dir: Direction,
	candidates: readonly Candidate[]
): string | undefined {
	const a = centre(from);
	let best: string | undefined;
	let bestScore = Infinity;
	for (const c of candidates) {
		const b = centre(c.rect);
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const horizontal = dir === "left" || dir === "right";
		const along = horizontal ? dx : dy;
		const across = horizontal ? dy : dx;
		const sign = dir === "right" || dir === "down" ? 1 : -1;
		if (along * sign <= 0 || Math.abs(across) > Math.abs(along)) continue;
		const score = Math.abs(along) + 2 * Math.abs(across);
		if (score < bestScore) {
			bestScore = score;
			best = c.id;
		}
	}
	return best;
}

/** The candidate with the closest centre. */
export function nearest(from: Rect, candidates: readonly Candidate[]): string | undefined {
	const a = centre(from);
	let best: string | undefined;
	let bestDist = Infinity;
	for (const c of candidates) {
		const b = centre(c.rect);
		const d = Math.hypot(b.x - a.x, b.y - a.y);
		if (d < bestDist) {
			bestDist = d;
			best = c.id;
		}
	}
	return best;
}

/** Top to bottom, then left to right. */
export function readingOrder<T extends { rect: Rect }>(items: readonly T[]): T[] {
	return [...items].sort((p, q) => p.rect.y - q.rect.y || p.rect.x - q.rect.x);
}
