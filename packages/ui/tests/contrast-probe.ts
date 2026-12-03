import { type Rgb, wcagRatio } from "../src/lib/utils/color-space";

/** sRGB 0-255 (not premultiplied) and alpha 0-1. */
export type RGBA = [r: number, g: number, b: number, a: number];

let ctx: CanvasRenderingContext2D | null = null;
/** Any computed CSS color (oklab, oklch, color(srgb ...), color-mix results) as sRGB 0-255 plus alpha, read off a canvas pixel. */
export function rgba(color: string): RGBA {
	ctx ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	if (!ctx) throw new Error("no 2d canvas");
	ctx.clearRect(0, 0, 1, 1);
	ctx.fillStyle = "#000";
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, 1, 1);
	const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
	return [r as number, g as number, b as number, (a as number) / 255];
}

/** `fg` painted over the opaque `bg` (0-255; any alpha on `bg` is ignored). */
export function over([r, g, b, a]: RGBA, bg: readonly number[]): Rgb {
	return [r * a + bg[0]! * (1 - a), g * a + bg[1]! * (1 - a), b * a + bg[2]! * (1 - a)];
}

/** WCAG contrast ratio of two opaque 0-255 colors (a fourth alpha entry is ignored): the ratio the library ships. */
export function contrast(a: readonly number[], b: readonly number[]): number {
	const unit = (c: readonly number[]): Rgb => [c[0]! / 255, c[1]! / 255, c[2]! / 255];
	return wcagRatio(unit(a), unit(b));
}
