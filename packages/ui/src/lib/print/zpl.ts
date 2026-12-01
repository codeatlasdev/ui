// ─── @codeatlasdev/ui/print: a canvas to a ZPL raster label ───────────────────
//
// A label printer takes a picture as `^GFA`: one bit a dot, a black dot a 1, rows padded to whole
// bytes, written as hex. This module goes from a canvas (or its `ImageData`) to those bytes in four
// steps, none of which needs a DOM: fit the picture into the label (millimetres to dots), flatten it
// onto white, turn grey into black and white (a threshold, or dithering), pack it. The preview PNG
// and the ZPL are written from the same packed bytes, so what the operator sees is what prints.
//
// The canvas is injected: anything with `getContext("2d").getImageData` works (a Konva stage's
// `toCanvas()`, an `OffscreenCanvas`, a test double), and so does an `ImageData` itself.

export type LabelMedia = "gap" | "black_mark" | "continuous";
export type LabelMethod = "thermal_transfer" | "direct_thermal";
export type Dither = "none" | "floyd-steinberg" | "ordered";

/** RGBA pixels, row by row, like the browser's `ImageData`. */
export interface PixelSource {
	width: number;
	height: number;
	data: Uint8ClampedArray | Uint8Array;
}

/** What `toZplRaster` reads from: a `<canvas>`, an `OffscreenCanvas` or any object shaped like one. */
export interface CanvasLike {
	width: number;
	height: number;
	getContext(
		id: "2d"
	): { getImageData(x: number, y: number, w: number, h: number): PixelSource } | null;
}

export interface LabelOptions {
	/** Label width in millimetres. */
	widthMm: number;
	/** Label length in millimetres. */
	heightMm: number;
	/** Print head density, dots per inch. Default 203. */
	dpi?: number;
	/** `gap` (`^MNY`, the default), `black_mark` (`^MNM`) or `continuous` (`^MNN`). */
	media?: LabelMedia;
	/** `thermal_transfer` (`^MTT`, the default) or `direct_thermal` (`^MTD`). */
	method?: LabelMethod;
	/** Grey level, 0 to 255, below which a pixel is black. Higher prints more black. Default 128. */
	threshold?: number;
	/** `none` (default) cuts at `threshold`; `floyd-steinberg` and `ordered` fake greys with dots. */
	dither?: Dither;
	/** Blank border in millimetres: one number for all sides, or per axis. Default 0. */
	marginMm?: number | { x?: number; y?: number };
}

export interface LabelRaster {
	/** Label width in dots. */
	width: number;
	/** Label length in dots. */
	height: number;
	bytesPerRow: number;
	/** Packed rows, most significant bit first, a black dot is a 1. */
	data: Uint8Array;
	/** How many dots are black. */
	black: number;
	/** FNV-1a of the size and the bytes, 8 hex digits. */
	hash: string;
}

export const DEFAULT_DPI = 203;

export class PrintError extends Error {
	/** `cors`: the canvas is tainted; `empty`: nothing to print; `options`: a size or a level is out of range. */
	readonly code: "cors" | "empty" | "options";
	constructor(code: PrintError["code"], message: string) {
		super(`[ca-ui] ${message}`);
		this.name = "PrintError";
		this.code = code;
	}
}

/** Millimetres to printer dots, rounded to the nearest dot: 100 mm is 799 dots and 50 mm is 400 at 203 dpi. */
export function mmToDots(mm: number, dpi = DEFAULT_DPI): number {
	if (!Number.isFinite(mm) || mm < 0)
		throw new PrintError("options", `a size in mm must be a number from 0 up, got ${mm}`);
	if (!Number.isFinite(dpi) || dpi <= 0)
		throw new PrintError("options", `dpi must be a positive number, got ${dpi}`);
	return Math.round((mm / 25.4) * dpi);
}

/** FNV-1a over the size and the packed bytes: the same raster always has the same hash, in the ZPL and in the preview. */
export function rasterHash(width: number, height: number, data: Uint8Array): string {
	let h = 0x811c9dc5;
	const mix = (b: number) => {
		h = Math.imul(h ^ (b & 0xff), 0x01000193);
	};
	for (const n of [width, height]) for (let s = 24; s >= 0; s -= 8) mix(n >>> s);
	for (let i = 0; i < data.length; i++) mix(data[i]);
	return (h >>> 0).toString(16).padStart(8, "0");
}

function isCanvas(source: CanvasLike | PixelSource): source is CanvasLike {
	return "getContext" in source && typeof source.getContext === "function";
}

/** The pixels of a canvas; a canvas that a cross-origin picture tainted is an explicit error, never an empty label. */
function readPixels(source: CanvasLike | PixelSource): PixelSource {
	let pixels: PixelSource;
	if (isCanvas(source)) {
		if (!(source.width > 0 && source.height > 0))
			throw new PrintError("empty", "the canvas has no size, there is nothing to print");
		const ctx = source.getContext("2d");
		if (!ctx) throw new PrintError("empty", "the canvas has no 2d context to read");
		try {
			pixels = ctx.getImageData(0, 0, source.width, source.height);
		} catch (error) {
			if (error instanceof Error && error.name === "SecurityError")
				throw new PrintError(
					"cors",
					'imagem sem CORS: the canvas is tainted by a picture from another origin; load it with crossOrigin="anonymous" and a CORS header'
				);
			throw error;
		}
	} else pixels = source;
	if (
		!(pixels.width > 0 && pixels.height > 0) ||
		pixels.data.length < pixels.width * pixels.height * 4
	)
		throw new PrintError("empty", "the canvas has no pixels to print");
	return pixels;
}

/** Grey level 0 to 255 per destination pixel: the source pixels it covers averaged, on white where transparent. */
function fitGrey(
	src: PixelSource,
	area: { x: number; y: number; w: number; h: number },
	w: number,
	h: number
) {
	const grey = new Float32Array(w * h).fill(255);
	// One uniform scale, the picture centred in the area: a canvas of another ratio is never stretched.
	const scale = Math.min(area.w / src.width, area.h / src.height);
	const dw = Math.max(1, Math.min(area.w, Math.round(src.width * scale)));
	const dh = Math.max(1, Math.min(area.h, Math.round(src.height * scale)));
	const ox = area.x + Math.floor((area.w - dw) / 2);
	const oy = area.y + Math.floor((area.h - dh) / 2);
	const px = src.width / dw;
	const py = src.height / dh;
	for (let y = 0; y < dh; y++) {
		const y0 = Math.floor(y * py);
		const y1 = Math.max(y0 + 1, Math.min(src.height, Math.ceil((y + 1) * py)));
		for (let x = 0; x < dw; x++) {
			const x0 = Math.floor(x * px);
			const x1 = Math.max(x0 + 1, Math.min(src.width, Math.ceil((x + 1) * px)));
			let sum = 0;
			for (let sy = y0; sy < y1; sy++) {
				for (let sx = x0; sx < x1; sx++) {
					const i = (sy * src.width + sx) * 4;
					const a = src.data[i + 3] / 255;
					const lum = 0.299 * src.data[i] + 0.587 * src.data[i + 1] + 0.114 * src.data[i + 2];
					sum += lum * a + 255 * (1 - a);
				}
			}
			grey[(oy + y) * w + ox + x] = sum / ((y1 - y0) * (x1 - x0));
		}
	}
	return grey;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Greys to black (true) and white, inside the printable area only: the margin stays white whatever the dither does. */
function binarize(grey: Float32Array, w: number, h: number, threshold: number, dither: Dither) {
	const black = new Uint8Array(w * h);
	if (dither === "floyd-steinberg") {
		const err = Float32Array.from(grey);
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const i = y * w + x;
				const old = err[i];
				const isBlack = old < threshold;
				black[i] = isBlack ? 1 : 0;
				const e = old - (isBlack ? 0 : 255);
				if (x + 1 < w) err[i + 1] += (e * 7) / 16;
				if (y + 1 < h) {
					if (x > 0) err[i + w - 1] += (e * 3) / 16;
					err[i + w] += (e * 5) / 16;
					if (x + 1 < w) err[i + w + 1] += e / 16;
				}
			}
		}
	} else if (dither === "ordered") {
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const cut = threshold + ((BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * 255;
				black[y * w + x] = grey[y * w + x] < cut ? 1 : 0;
			}
		}
	} else for (let i = 0; i < black.length; i++) black[i] = grey[i] < threshold ? 1 : 0;
	return black;
}

/**
 * The label as bytes: `source` fitted into the label minus the margins (centred, ratio kept), flattened
 * onto white and cut to black and white. Pure: no DOM beyond what the canvas itself offers.
 */
export function rasterize(source: CanvasLike | PixelSource, options: LabelOptions): LabelRaster {
	const { dpi = DEFAULT_DPI, threshold = 128, dither = "none", marginMm = 0 } = options;
	if (!(options.widthMm > 0) || !(options.heightMm > 0))
		throw new PrintError(
			"options",
			`the label size must be positive, got ${options.widthMm} x ${options.heightMm} mm`
		);
	if (!(threshold >= 0 && threshold <= 255))
		throw new PrintError("options", `threshold must be between 0 and 255, got ${threshold}`);
	const width = mmToDots(options.widthMm, dpi);
	const height = mmToDots(options.heightMm, dpi);
	const margin = typeof marginMm === "number" ? { x: marginMm, y: marginMm } : marginMm;
	const mx = mmToDots(margin.x ?? 0, dpi);
	const my = mmToDots(margin.y ?? 0, dpi);
	const area = { x: mx, y: my, w: width - 2 * mx, h: height - 2 * my };
	if (area.w < 1 || area.h < 1)
		throw new PrintError("options", "the margins leave no room for the picture");

	const grey = fitGrey(readPixels(source), area, width, height);
	const mono = binarize(grey, width, height, threshold, dither);
	const bytesPerRow = Math.ceil(width / 8);
	const data = new Uint8Array(bytesPerRow * height);
	let black = 0;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (!mono[y * width + x]) continue;
			// The margin is white by definition: dithering never reaches it because `fit` painted it 255.
			data[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7);
			black++;
		}
	}
	return { width, height, bytesPerRow, data, black, hash: rasterHash(width, height, data) };
}

const MEDIA: Record<LabelMedia, string> = { gap: "^MNY", black_mark: "^MNM", continuous: "^MNN" };
const METHOD: Record<LabelMethod, string> = { thermal_transfer: "^MTT", direct_thermal: "^MTD" };

function toHex(data: Uint8Array): string {
	let out = "";
	for (let i = 0; i < data.length; i++) out += data[i].toString(16).toUpperCase().padStart(2, "0");
	return out;
}

/**
 * ZPL for a label: method, media, size and the picture as an uncompressed `^GFA`. The `^FX` comment
 * carries the raster hash that `previewLabel` returns, so the two can be matched.
 */
export function toZplRaster(source: CanvasLike | PixelSource, options: LabelOptions): string {
	const raster = rasterize(source, options);
	const { media = "gap", method = "thermal_transfer" } = options;
	const total = raster.data.length;
	return [
		"^XA",
		METHOD[method],
		MEDIA[media],
		`^PW${raster.width}`,
		`^LL${raster.height}`,
		`^FX ca-raster ${raster.hash}`,
		`^FO0,0^GFA,${total},${total},${raster.bytesPerRow},${toHex(raster.data)}^FS`,
		"^XZ",
	].join("\n");
}

// ── Preview: the same bytes as a PNG ──────────────────────────────────────────

const CRC = (() => {
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		table[n] = c >>> 0;
	}
	return table;
})();

function crc32(bytes: Uint8Array): number {
	let c = 0xffffffff;
	for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, body: Uint8Array): Uint8Array {
	const out = new Uint8Array(12 + body.length);
	const view = new DataView(out.buffer);
	view.setUint32(0, body.length);
	for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
	out.set(body, 8);
	view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
	return out;
}

/** zlib stream of stored (uncompressed) deflate blocks: no compressor needed, and byte for byte reproducible. */
function zlibStored(raw: Uint8Array): Uint8Array {
	const blocks = Math.max(1, Math.ceil(raw.length / 65535));
	const out = new Uint8Array(2 + raw.length + blocks * 5 + 4);
	out[0] = 0x78;
	out[1] = 0x01;
	let at = 2;
	for (let b = 0; b < blocks; b++) {
		const part = raw.subarray(b * 65535, (b + 1) * 65535);
		out[at++] = b === blocks - 1 ? 1 : 0;
		out[at++] = part.length & 0xff;
		out[at++] = part.length >>> 8;
		out[at++] = ~part.length & 0xff;
		out[at++] = (~part.length >>> 8) & 0xff;
		out.set(part, at);
		at += part.length;
	}
	let a = 1;
	let s = 0;
	for (let i = 0; i < raw.length; i++) {
		a = (a + raw[i]) % 65521;
		s = (s + a) % 65521;
	}
	new DataView(out.buffer).setUint32(at, ((s << 16) | a) >>> 0);
	return out;
}

/** A raster as a 1-bit greyscale PNG (black dots black), the preview of what the printer will draw. */
export function rasterToPng(raster: LabelRaster): Uint8Array {
	const { width, height, bytesPerRow, data } = raster;
	const rows = new Uint8Array((bytesPerRow + 1) * height);
	for (let y = 0; y < height; y++) {
		for (let i = 0; i < bytesPerRow; i++) {
			let byte = ~data[y * bytesPerRow + i] & 0xff;
			// Padding bits past the last dot stay white (1) so the picture has no ragged edge.
			if (i === bytesPerRow - 1 && width % 8) byte |= 0xff >> (width % 8);
			rows[y * (bytesPerRow + 1) + 1 + i] = byte;
		}
	}
	const head = new Uint8Array(13);
	const view = new DataView(head.buffer);
	view.setUint32(0, width);
	view.setUint32(4, height);
	head[8] = 1; // bit depth
	// colour type 0 (greyscale), compression 0, filter 0, no interlace: already zero.
	const parts = [
		Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
		chunk("IHDR", head),
		chunk("IDAT", zlibStored(rows)),
		chunk("IEND", new Uint8Array()),
	];
	const png = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let at = 0;
	for (const p of parts) {
		png.set(p, at);
		at += p.length;
	}
	return png;
}

/**
 * The preview of the label: a PNG written from the very raster `toZplRaster` prints, with its `hash`
 * (the one in the ZPL's `^FX` line). Show it with `new Blob([png], { type: "image/png" })`.
 */
export function previewLabel(source: CanvasLike | PixelSource, options: LabelOptions) {
	const raster = rasterize(source, options);
	return {
		png: rasterToPng(raster),
		hash: raster.hash,
		width: raster.width,
		height: raster.height,
	};
}
