// ─── Stage layout (#668): the best-fit grid of a voice or video room ──────────────────────────────
// Pure functions: no DOM, no Svelte. `StageGrid` calls them with the measured size of its box.

export interface Area {
	width: number;
	height: number;
}

/** Columns, rows and the size of one tile, in whole pixels. */
export interface Fit {
	cols: number;
	rows: number;
	width: number;
	height: number;
}

/** The focused tile and the size of each tile of the strip beside or below it. */
export interface Spotlight {
	main: { width: number; height: number };
	strip: { width: number; height: number };
}

export interface FitOptions {
	/** Width over height of a tile. Default 16/9. */
	aspect?: number;
	/** Pixels between tiles. Default 8. */
	gap?: number;
}

const DEFAULT_ASPECT = 16 / 9;
const DEFAULT_GAP = 8;

/** `"16/9"`, `"1/1"` or a number (width over height) to a number; anything unusable is 16/9. */
export function parseAspect(aspect: string | number): number {
	if (typeof aspect === "number")
		return aspect > 0 && Number.isFinite(aspect) ? aspect : DEFAULT_ASPECT;
	const [w, h] = aspect.split("/").map(Number);
	const ratio = h === undefined ? w : w / h;
	return ratio > 0 && Number.isFinite(ratio) ? ratio : DEFAULT_ASPECT;
}

/** The largest tile of `aspect` that fits `cols` x `rows` in `area`, as a width in float pixels. */
function tileWidth(cols: number, rows: number, area: Area, aspect: number, gap: number): number {
	return Math.min(
		(area.width - gap * (cols - 1)) / cols,
		((area.height - gap * (rows - 1)) / rows) * aspect
	);
}

/**
 * The column count that makes `count` tiles of `aspect` as large as the area allows, with no scroll:
 * tries every column count (O(n)) and keeps the widest tile; a tie keeps the fewer columns. Sizes are
 * whole pixels (floored, so the grid never overflows by a rounding error). The last row may be short.
 */
export function bestFit(count: number, area: Area, options: FitOptions = {}): Fit {
	const aspect = options.aspect ?? DEFAULT_ASPECT;
	const gap = options.gap ?? DEFAULT_GAP;
	const n = Math.floor(count);
	if (n < 1) return { cols: 0, rows: 0, width: 0, height: 0 };
	let best = { cols: 1, rows: n, w: -Infinity };
	for (let cols = 1; cols <= n; cols++) {
		const rows = Math.ceil(n / cols);
		const w = tileWidth(cols, rows, area, aspect, gap);
		if (w > best.w) best = { cols, rows, w };
	}
	const width = Math.max(0, Math.floor(best.w));
	return { cols: best.cols, rows: best.rows, width, height: Math.floor(width / aspect) };
}

export interface VisibleOptions extends FitOptions {
	/** Tiles narrower than this are not shown; the rest are summarized. Default 0. */
	minTileWidth?: number;
	/** Hard cap on shown tiles. */
	maxTiles?: number;
}

/**
 * How many of `total` tiles to show: the most that still reach `minTileWidth` in `area`, at most
 * `maxTiles`, at least one. The rest become the "+N" tile.
 */
export function visibleCount(total: number, area: Area, options: VisibleOptions = {}): number {
	const cap = Math.min(Math.floor(total), options.maxTiles ?? Infinity);
	if (cap < 1) return 0;
	const min = options.minTileWidth ?? 0;
	let n = cap;
	while (n > 1 && bestFit(n, area, options).width < min) n--;
	return n;
}

/** `keys` in the order they were first seen: a key keeps its place, a new one goes last, one that left is dropped. */
export function stableOrder(previous: readonly string[], keys: readonly string[]): string[] {
	const present = new Set(keys);
	const kept = previous.filter((k) => present.has(k));
	const seen = new Set(kept);
	return kept.concat(keys.filter((k) => !seen.has(k)));
}

/** Share of the stage the strip takes on its short side. */
const STRIP = 0.2;

/**
 * The focused tile and one strip tile: the strip is a fifth of the height (`side: "bottom"`) or of the
 * width (`"end"`), and the focused tile takes what is left, at `aspect`.
 */
export function spotlightLayout(
	area: Area,
	options: FitOptions & { side?: "bottom" | "end" } = {}
): Spotlight {
	const aspect = options.aspect ?? DEFAULT_ASPECT;
	const gap = options.gap ?? DEFAULT_GAP;
	const below = (options.side ?? "bottom") === "bottom";
	const stripH = below
		? Math.round(area.height * STRIP)
		: Math.round((area.width * STRIP) / aspect);
	const stripW = Math.round(stripH * aspect);
	const room: Area = below
		? { width: area.width, height: area.height - gap - stripH }
		: { width: area.width - gap - stripW, height: area.height };
	const width = Math.max(0, Math.floor(Math.min(room.width, room.height * aspect)));
	return {
		main: { width, height: Math.floor(width / aspect) },
		strip: { width: stripW, height: stripH },
	};
}
