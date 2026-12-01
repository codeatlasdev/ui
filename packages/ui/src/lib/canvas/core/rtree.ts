import type { Point, Rect } from "./types.js";

export interface SpatialIndex {
	/** Ids whose rect touches `area` (default) or lies inside it. */
	search(area: Rect, mode?: "touch" | "contain"): string[];
	/** Ids within `tolerance` of `p` (0: under it), in the order they were given. */
	hit(p: Point, tolerance?: number): string[];
}

interface Box {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}
interface Leaf extends Box {
	id: string;
	order: number;
}
interface Branch extends Box {
	kids: (Branch | Leaf)[];
}

const FAN = 16;

function cover(kids: Box[]): Box {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const k of kids) {
		if (k.minX < minX) minX = k.minX;
		if (k.minY < minY) minY = k.minY;
		if (k.maxX > maxX) maxX = k.maxX;
		if (k.maxY > maxY) maxY = k.maxY;
	}
	return { minX, minY, maxX, maxY };
}

// Sort-tile-recursive packing: slices by x, then packs each slice by y.
function pack(items: (Branch | Leaf)[]): Branch | undefined {
	if (items.length === 0) return undefined;
	let level = items;
	while (level.length > FAN || level[0] === undefined || !("kids" in level[0])) {
		const pages = Math.ceil(level.length / FAN);
		const slices = Math.ceil(Math.sqrt(pages));
		const perSlice = slices * FAN;
		const byX = [...level].sort((a, b) => a.minX + a.maxX - (b.minX + b.maxX));
		const next: Branch[] = [];
		for (let i = 0; i < byX.length; i += perSlice) {
			const slice = byX.slice(i, i + perSlice).sort((a, b) => a.minY + a.maxY - (b.minY + b.maxY));
			for (let j = 0; j < slice.length; j += FAN) {
				const kids = slice.slice(j, j + FAN);
				next.push({ ...cover(kids), kids });
			}
		}
		level = next;
	}
	return level.length === 1 ? (level[0] as Branch) : { ...cover(level), kids: level };
}

/** A packed R-tree over `items`. Build it again when they move: for thousands of rects that is under a millisecond. */
export function buildIndex(items: { id: string; rect: Rect }[]): SpatialIndex {
	const leaves: Leaf[] = items.map(({ id, rect }, order) => ({
		id,
		order,
		minX: rect.x,
		minY: rect.y,
		maxX: rect.x + rect.width,
		maxY: rect.y + rect.height,
	}));
	const root = pack(leaves);

	function walk(box: Box, accept: (leaf: Leaf) => boolean): string[] {
		const found: Leaf[] = [];
		const stack: Branch[] = root ? [root] : [];
		while (stack.length) {
			const node = stack.pop() as Branch;
			for (const k of node.kids) {
				if (k.minX > box.maxX || k.maxX < box.minX || k.minY > box.maxY || k.maxY < box.minY)
					continue;
				if ("kids" in k) stack.push(k);
				else if (accept(k)) found.push(k);
			}
		}
		return found.sort((a, b) => a.order - b.order).map((l) => l.id);
	}

	return {
		search(area, mode = "touch") {
			const box = {
				minX: area.x,
				minY: area.y,
				maxX: area.x + area.width,
				maxY: area.y + area.height,
			};
			if (mode === "touch") return walk(box, () => true);
			return walk(
				box,
				(l) => l.minX >= box.minX && l.minY >= box.minY && l.maxX <= box.maxX && l.maxY <= box.maxY
			);
		},
		hit(p, tolerance = 0) {
			const box = {
				minX: p.x - tolerance,
				minY: p.y - tolerance,
				maxX: p.x + tolerance,
				maxY: p.y + tolerance,
			};
			return walk(box, (l) => {
				const dx = Math.max(l.minX - p.x, 0, p.x - l.maxX);
				const dy = Math.max(l.minY - p.y, 0, p.y - l.maxY);
				return Math.hypot(dx, dy) <= tolerance;
			});
		},
	};
}
