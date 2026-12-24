// The geometry of a `FloatingWindow` (#2337), in viewport px. Pure, so an app can prepare or validate a saved rect.

export interface FloatingRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

interface Size {
	width: number;
	height: number;
}

/** A side or a corner of the viewport a window docks to. */
export type DockZone = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

const between = (n: number, low: number, high: number) => Math.min(Math.max(n, low), high);

/**
 * `rect` brought inside `viewport`: no smaller than `min` (nor larger than the viewport), then moved until the
 * whole window shows.
 */
export function clampRect(
	rect: FloatingRect,
	viewport: Size,
	min: Size = { width: 280, height: 200 }
): FloatingRect {
	const width = Math.round(
		between(rect.width, Math.min(min.width, viewport.width), viewport.width)
	);
	const height = Math.round(
		between(rect.height, Math.min(min.height, viewport.height), viewport.height)
	);
	return {
		x: Math.round(between(rect.x, 0, viewport.width - width)),
		y: Math.round(between(rect.y, 0, viewport.height - height)),
		width,
		height,
	};
}

/** Where a window opens without a rect: the bottom-right corner, 16px off the edges. */
export function defaultRect(
	viewport: Size,
	size: Size = { width: 380, height: 520 }
): FloatingRect {
	return clampRect(
		{ x: viewport.width - size.width - 16, y: viewport.height - size.height - 16, ...size },
		viewport
	);
}

/** The dock zone under a pointer within 24px of an edge (two edges: a corner), else `null`. */
export function zoneAt(x: number, y: number, viewport: Size): DockZone | null {
	const v = y < 24 ? "n" : y > viewport.height - 24 ? "s" : "";
	const h = x < 24 ? "w" : x > viewport.width - 24 ? "e" : "";
	return (`${v}${h}` || null) as DockZone | null;
}

/** The half (a side) or quarter (a corner) of the viewport a docked window takes. */
export function zoneRect(zone: DockZone, viewport: Size): FloatingRect {
	const width = /[ew]/.test(zone) ? viewport.width / 2 : viewport.width;
	const height = /[ns]/.test(zone) ? viewport.height / 2 : viewport.height;
	return {
		x: zone.includes("e") ? viewport.width - width : 0,
		y: zone.includes("s") ? viewport.height - height : 0,
		width,
		height,
	};
}

/** `rect` with the edge or corner `edge` dragged by `dx`, `dy`: the opposite side stays where it is. */
export function resizeRect(
	rect: FloatingRect,
	edge: DockZone,
	dx: number,
	dy: number,
	viewport: Size,
	min: Size
): FloatingRect {
	let { x, y, width, height } = rect;
	const right = x + width;
	const bottom = y + height;
	if (edge.includes("e")) width = between(width + dx, min.width, viewport.width - x);
	if (edge.includes("s")) height = between(height + dy, min.height, viewport.height - y);
	if (edge.includes("w")) {
		x = between(x + dx, 0, right - min.width);
		width = right - x;
	}
	if (edge.includes("n")) {
		y = between(y + dy, 0, bottom - min.height);
		height = bottom - y;
	}
	return clampRect({ x, y, width, height }, viewport, min);
}

/** `rect` after an arrow key: 16px of movement, or of size with Shift. `null`: the key does nothing. */
export function arrowRect(
	key: { key: string; shiftKey: boolean },
	rect: FloatingRect,
	resizable: boolean
): FloatingRect | null {
	const dx = key.key === "ArrowLeft" ? -16 : key.key === "ArrowRight" ? 16 : 0;
	const dy = key.key === "ArrowUp" ? -16 : key.key === "ArrowDown" ? 16 : 0;
	if ((!dx && !dy) || (key.shiftKey && !resizable)) return null;
	return key.shiftKey
		? { ...rect, width: rect.width + dx, height: rect.height + dy }
		: { ...rect, x: rect.x + dx, y: rect.y + dy };
}
