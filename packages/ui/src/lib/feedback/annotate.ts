import { clamp01 } from "../utils/math.js";

// ─── Annotation geometry, in fractions of the picture (0..1) so it does not depend on its size ─
export type Point = { x: number; y: number };
export type Shape =
	| { kind: "rect"; a: Point; b: Point }
	| { kind: "hide"; a: Point; b: Point }
	| { kind: "arrow"; a: Point; b: Point }
	| { kind: "text"; at: Point; text: string };

/** The box between two corners, whichever way the drag went. */
export function normalizeRect(a: Point, b: Point): { x: number; y: number; w: number; h: number } {
	return {
		x: Math.min(a.x, b.x),
		y: Math.min(a.y, b.y),
		w: Math.abs(a.x - b.x),
		h: Math.abs(a.y - b.y),
	};
}

/** The pointer after an arrow key: 1% of the picture, 10% with Shift, kept inside it. Another key leaves it. */
export function moveCursor(p: Point, key: string, shift: boolean): Point {
	const step = shift ? 0.1 : 0.01;
	const dx = key === "ArrowRight" ? step : key === "ArrowLeft" ? -step : 0;
	const dy = key === "ArrowDown" ? step : key === "ArrowUp" ? -step : 0;
	if (!dx && !dy) return p;
	return { x: clamp01(p.x + dx), y: clamp01(p.y + dy) };
}

/** The two barbs of an arrow from `a` to `b`, `size` long, 25 degrees either side of the shaft. */
export function arrowHead(a: Point, b: Point, size: number): [Point, Point] {
	const angle = Math.atan2(b.y - a.y, b.x - a.x);
	const barb = (turn: number): Point => ({
		x: b.x - size * Math.cos(angle + turn),
		y: b.y - size * Math.sin(angle + turn),
	});
	const spread = Math.PI / 7.2;
	return [barb(spread), barb(-spread)];
}

/** The colour of every annotation: it must read on any screenshot, so it is a fixed red, not a theme token. */
export const ANNOTATION_COLOR = "#e5322b";

/** The box that hides part of the picture: opaque and the same in every theme. */
export const HIDE_COLOR = "#111111";

/** Stroke width and type size for a picture `w` px wide. */
export const strokeFor = (w: number): number => Math.max(2, Math.round(w / 220));
export const fontFor = (h: number): number => Math.max(14, Math.round(h / 28));

/** Drawing order: every Hide box last, so nothing drawn later reaches over what it hides. */
export const stacked = (shapes: readonly Shape[]): Shape[] =>
	[...shapes].sort((a, b) => Number(a.kind === "hide") - Number(b.kind === "hide"));
