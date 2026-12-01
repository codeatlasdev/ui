import { ZOOM_STEP } from "./camera.js";

export interface WheelLike {
	deltaX: number;
	deltaY: number;
	/** 0 pixels, 1 lines, 2 pages. */
	deltaMode: number;
	ctrlKey: boolean;
	metaKey: boolean;
}
export type WheelAction =
	| { type: "zoom"; factor: number }
	| { type: "pan"; dx: number; dy: number };

// A mouse notch is 3 lines in Firefox and 100 px in Chromium: both read as 100.
const LINE_PX = 100 / 3;
const PAGE_PX = 800;
// A pinch sends small deltas; a ctrl+wheel notch sends a large one, capped so it zooms about one step.
const PINCH_RATE = 0.01;
const PINCH_CAP = 20;
// A pixel delta this large, whole and not sideways, is a mouse notch; a trackpad scroll is smaller or fractional.
const NOTCH_PX = 50;

/** Reads a wheel event in pixels, whatever its `deltaMode`. */
export function normalizeWheel(e: WheelLike): { dx: number; dy: number } {
	const k = e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? PAGE_PX : 1;
	return { dx: e.deltaX * k, dy: e.deltaY * k };
}

/**
 * What a wheel event means. Ctrl or meta (a trackpad pinch arrives as ctrl+wheel) zooms smoothly; a
 * mouse notch zooms by one step; any other scroll pans. `mode="pan"` makes a notch pan too.
 */
export function wheelAction(e: WheelLike, mode: "zoom" | "pan" = "zoom"): WheelAction {
	const { dx, dy } = normalizeWheel(e);
	if (e.ctrlKey || e.metaKey) {
		const capped = Math.max(-PINCH_CAP, Math.min(PINCH_CAP, dy));
		return { type: "zoom", factor: Math.exp(-capped * PINCH_RATE) };
	}
	const notch = e.deltaMode !== 0 || (dx === 0 && Number.isInteger(dy) && Math.abs(dy) >= NOTCH_PX);
	if (notch && mode === "zoom") return { type: "zoom", factor: dy < 0 ? ZOOM_STEP : 1 / ZOOM_STEP };
	return { type: "pan", dx: -dx, dy: -dy };
}
