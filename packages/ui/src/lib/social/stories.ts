import { clamp } from "../utils/math.js";
// ─── Story gestures and progress, pure so they test without a DOM ─────────────

export type TapZone = "prev" | "next";
/** What a pointer release means: a tap on a half, the end of a hold, a swipe down, or nothing. */
export type Release = "tap" | "hold" | "close" | "none";
export type SegmentState = "done" | "active" | "todo";

/** Which half of the stage a press at `x` landed on: the right half goes forward, the left back (mirrored in RTL). */
export function tapZone(x: number, rect: { left: number; width: number }, rtl = false): TapZone {
	const right = x - rect.left >= rect.width / 2;
	return right !== rtl ? "next" : "prev";
}

/** `index` kept inside `0..count-1` (0 when empty). */
export function clampIndex(index: number, count: number): number {
	return clamp(index, 0, Math.max(count - 1, 0));
}

/**
 * Reads a finished press. `holdMs` or longer is a hold (the story was paused under the finger, the release
 * just resumes it); a mostly vertical drag down of at least `swipe` px closes; a press that stayed within
 * `slop` px is a tap.
 */
export function classifyRelease(
	move: { dx: number; dy: number; ms: number },
	{ holdMs = 200, slop = 10, swipe = 96 }: { holdMs?: number; slop?: number; swipe?: number } = {}
): Release {
	if (move.dy >= swipe && move.dy > Math.abs(move.dx) * 1.5) return "close";
	if (Math.hypot(move.dx, move.dy) > slop) return "none";
	return move.ms >= holdMs ? "hold" : "tap";
}

/** One state per segment of the progress bar: earlier ones done, the current one active, later ones todo. */
export function segmentStates(index: number, count: number): SegmentState[] {
	return Array.from({ length: count }, (_, i) =>
		i < index ? "done" : i === index ? "active" : "todo"
	);
}
