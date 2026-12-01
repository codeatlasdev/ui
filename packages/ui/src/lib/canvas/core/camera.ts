import type { Camera, Point, Rect, Size } from "./types.js";

/** One step of the zoom buttons, the `+` and `-` keys and a mouse-wheel notch. */
export const ZOOM_STEP = 1.2;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function screenToWorld(c: Camera, p: Point): Point {
	return { x: (p.x - c.x) / c.z, y: (p.y - c.y) / c.z };
}

export function worldToScreen(c: Camera, p: Point): Point {
	return { x: p.x * c.z + c.x, y: p.y * c.z + c.y };
}

/** Multiplies the zoom by `factor` (within `limits`), keeping the world point under `anchor` still. */
export function zoomAt(
	c: Camera,
	factor: number,
	anchor: Point,
	limits: { min: number; max: number }
): Camera {
	const z = clamp(c.z * factor, limits.min, limits.max);
	if (z === c.z) return c;
	const k = z / c.z;
	return { x: anchor.x - (anchor.x - c.x) * k, y: anchor.y - (anchor.y - c.y) * k, z };
}

export function panBy(c: Camera, dx: number, dy: number): Camera {
	return { x: c.x + dx, y: c.y + dy, z: c.z };
}

/** The world area a viewport of `size` shows. */
export function visibleRect(c: Camera, size: Size): Rect {
	return { x: -c.x / c.z, y: -c.y / c.z, width: size.width / c.z, height: size.height / c.z };
}

/** The camera that shows `rect` centred in the viewport, `padding` px clear on every side. */
export function fitBounds(
	rect: Rect,
	size: Size,
	o: { padding?: number; min: number; max: number }
): Camera {
	const pad = o.padding ?? 0;
	const availW = Math.max(1, size.width - 2 * pad);
	const availH = Math.max(1, size.height - 2 * pad);
	const z = clamp(
		Math.min(availW / Math.max(1, rect.width), availH / Math.max(1, rect.height)),
		o.min,
		o.max
	);
	return {
		x: size.width / 2 - (rect.x + rect.width / 2) * z,
		y: size.height / 2 - (rect.y + rect.height / 2) * z,
		z,
	};
}

function clampAxis(offset: number, view: number, start: number, length: number, z: number) {
	const span = length * z;
	if (span <= view) return (view - span) / 2 - start * z;
	return clamp(offset, view - (start + length) * z, 0 - start * z);
}

/** Keeps `extent` (a fixed stage) covering the viewport; a stage smaller than the viewport is centred. */
export function clampToExtent(c: Camera, size: Size, extent: Rect): Camera {
	return {
		x: clampAxis(c.x, size.width, extent.x, extent.width, c.z),
		y: clampAxis(c.y, size.height, extent.y, extent.height, c.z),
		z: c.z,
	};
}
