/**
 * The pure half of `ImageCrop`: where the frame sits in the source picture and how big the file is.
 *
 * `focal` is the frame's pan position on each axis: `0` puts the frame against the left (top) edge, `1`
 * against the right (bottom) edge and `0.5` centers it. It is the same mapping as CSS `object-position`
 * with `object-fit: cover`, so a saved focal point can be shown later with
 * `object-position: ${x * 100}% ${y * 100}%` without cutting the file.
 */

import { clamp01 } from "../utils/math.js";

/** Frame position on each axis, from 0 to 1. */
export interface CropFocal {
	x: number;
	y: number;
}

/** A rectangle in source pixels. */
export interface CropRect {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface CropPlanInput {
	/** Natural size of the picture. */
	src: { width: number; height: number };
	/** The slot: only its ratio sets the frame, and `w`, `h` may be pixels (`1920`, `1080`) or the ratio (`16`, `9`). */
	aspect: { w: number; h: number };
	/** Frame position. @default { x: 0.5, y: 0.5 } */
	focal?: CropFocal;
	/** Output scale: `2` writes twice the pixels of the slot. @default 2 */
	retina?: number;
	/** CSS pixels of the slot's long edge before the retina scale. @default 1920 */
	longEdge?: number;
}

export interface CropPlan {
	/** The part of the source to read, in whole source pixels, always inside the source. */
	crop: CropRect;
	/** The file size to write: the slot at `longEdge` times `retina`. */
	output: { width: number; height: number };
	retina: number;
}

/** The step of one arrow key on the frame. */
export const FOCAL_STEP = 0.02;

/** A focal fraction in `[0, 1]`; the center for a non-finite value (a focal point from a prop may be anything). */
const focalFraction = (n: number) => (Number.isFinite(n) ? clamp01(n) : 0.5);
const positive = (n: number | undefined, fallback: number) =>
	n !== undefined && Number.isFinite(n) && n > 0 ? n : fallback;

export function cropPlan(input: CropPlanInput): CropPlan {
	const W = Math.max(0, Math.round(positive(input.src.width, 0)));
	const H = Math.max(0, Math.round(positive(input.src.height, 0)));
	const aw = positive(input.aspect.w, 1);
	const ah = positive(input.aspect.h, 1);
	const retina = positive(input.retina, 2);
	const edge = positive(input.longEdge, 1920);
	const focal = input.focal ?? { x: 0.5, y: 0.5 };

	// The largest frame of the slot's ratio that fits the picture.
	const fit = Math.min(W / aw, H / ah);
	const width = Math.min(W, Math.round(aw * fit));
	const height = Math.min(H, Math.round(ah * fit));
	const left = Math.round(focalFraction(focal.x) * (W - width));
	const top = Math.round(focalFraction(focal.y) * (H - height));

	const scale = (edge * retina) / Math.max(aw, ah);
	return {
		crop: { left, top, width, height },
		output: { width: Math.round(aw * scale), height: Math.round(ah * scale) },
		retina,
	};
}

/** The focal point that puts the frame where `crop` is: the inverse of `cropPlan`. An axis the frame fills reads `0.5`. */
export function focalFromCrop(src: { width: number; height: number }, crop: CropRect): CropFocal {
	const axis = (pos: number, room: number) => (room > 0 ? focalFraction(pos / room) : 0.5);
	return {
		x: axis(crop.left, src.width - crop.width),
		y: axis(crop.top, src.height - crop.height),
	};
}

/** Moves the focal point by whole steps (`1` is `FOCAL_STEP` to the right or down), kept inside 0..1. */
export function moveFocal(f: CropFocal, dx: number, dy: number, step = FOCAL_STEP): CropFocal {
	return { x: focalFraction(f.x + dx * step), y: focalFraction(f.y + dy * step) };
}

/**
 * Draws the frame of `img` into a canvas of `plan.output` and encodes it. `quality` is for JPEG.
 * The picture must be same-origin or served with CORS and loaded with `crossorigin`: a tainted canvas
 * cannot be read, and this rejects with the browser's `SecurityError`.
 */
export function renderCrop(
	img: CanvasImageSource,
	plan: CropPlan,
	mime: "image/jpeg" | "image/png" = "image/jpeg",
	quality = 0.92
): Promise<Blob> {
	const canvas = document.createElement("canvas");
	canvas.width = plan.output.width;
	canvas.height = plan.output.height;
	const ctx = canvas.getContext("2d");
	if (!ctx) return Promise.reject(new Error("2D canvas is not available"));
	if (mime === "image/jpeg") {
		// JPEG has no alpha: a transparent PNG would turn black.
		ctx.fillStyle = "#fff";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
	}
	const { left, top, width, height } = plan.crop;
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(img, left, top, width, height, 0, 0, canvas.width, canvas.height);
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error("The canvas could not be encoded"))),
			mime,
			quality
		)
	);
}
