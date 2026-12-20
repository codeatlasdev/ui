import { describe, expect, it } from "bun:test";
import { inflateSync } from "node:zlib";
import {
	type CanvasLike,
	type LabelOptions,
	mmToDots,
	type PixelSource,
	PrintError,
	previewLabel,
	rasterHash,
	rasterize,
	toZplRaster,
} from "../../src/lib/print/zpl.ts";

/** An RGBA picture from a grey level per pixel (alpha 255). */
function grey(width: number, height: number, levels: number[]): PixelSource {
	const data = new Uint8ClampedArray(width * height * 4);
	levels.forEach((v, i) => {
		data.set([v, v, v, 255], i * 4);
	});
	return { width, height, data };
}

/** 254 dpi is 10 dots per mm: 0.8 x 0.2 mm is exactly 8 x 2 dots. */
const tiny: LabelOptions = { widthMm: 0.8, heightMm: 0.2, dpi: 254 };
const checker = grey(8, 2, [0, 255, 0, 255, 0, 255, 0, 255, 255, 0, 255, 0, 255, 0, 255, 0]);

const gfa = (zpl: string) => {
	const m = zpl.match(/\^GFA,(\d+),(\d+),(\d+),([0-9A-F]*)\^FS/);
	if (!m) throw new Error("no ^GFA in the output");
	return { total: Number(m[1]), same: Number(m[2]), perRow: Number(m[3]), hex: m[4] };
};

describe("mmToDots (#1221)", () => {
	it("100 mm is 799 dots and 50 mm is 400 at 203 dpi", () => {
		expect(mmToDots(100)).toBe(799);
		expect(mmToDots(50)).toBe(400);
	});

	it("follows another density and rejects a negative or non-finite size", () => {
		expect(mmToDots(25.4, 300)).toBe(300);
		expect(mmToDots(0)).toBe(0);
		expect(() => mmToDots(-1)).toThrow(PrintError);
		expect(() => mmToDots(Number.NaN)).toThrow(PrintError);
	});
});

describe("toZplRaster media and method (#1221)", () => {
	it("maps gap, black_mark and continuous to ^MNY, ^MNM and ^MNN", () => {
		const out = (media: LabelOptions["media"]) => toZplRaster(checker, { ...tiny, media });
		expect(out("gap")).toContain("^MNY");
		expect(out("black_mark")).toContain("^MNM");
		expect(out("continuous")).toContain("^MNN");
		expect(out("gap")).not.toContain("^MNM");
	});

	it("defaults to gap labels and thermal transfer, and direct thermal is ^MTD", () => {
		const zpl = toZplRaster(checker, tiny);
		expect(zpl).toContain("^MTT");
		expect(zpl).toContain("^MNY");
		expect(toZplRaster(checker, { ...tiny, method: "direct_thermal" })).toContain("^MTD");
	});

	it("sets the label width and length in dots", () => {
		const zpl = toZplRaster(checker, { widthMm: 100, heightMm: 50 });
		expect(zpl).toContain("^PW799");
		expect(zpl).toContain("^LL400");
		expect(zpl.startsWith("^XA")).toBe(true);
		expect(zpl.trimEnd().endsWith("^XZ")).toBe(true);
	});
});

describe("toZplRaster ^GFA on a known bitmap (#1221)", () => {
	it("packs a checkerboard MSB first, a black pixel being a 1", () => {
		const { total, same, perRow, hex } = gfa(toZplRaster(checker, tiny));
		expect([total, same, perRow]).toEqual([2, 2, 1]);
		// 10101010 then 01010101.
		expect(hex).toBe("AA55");
	});

	it("pads a row that is not a multiple of 8 dots with white", () => {
		// 10 dots wide, all black: two bytes a row, the second byte keeps its last 6 bits white.
		const px = grey(10, 1, Array(10).fill(0));
		const { total, perRow, hex } = gfa(toZplRaster(px, { widthMm: 1, heightMm: 0.1, dpi: 254 }));
		expect([total, perRow]).toEqual([2, 2]);
		expect(hex).toBe("FFC0");
	});

	it("an all-white label is zero bytes, not an empty command", () => {
		const { hex } = gfa(toZplRaster(grey(8, 1, Array(8).fill(255)), { ...tiny, heightMm: 0.1 }));
		expect(hex).toBe("00");
	});

	it("composites transparent pixels on white", () => {
		const data = new Uint8ClampedArray(8 * 4); // fully transparent black
		const { hex } = gfa(toZplRaster({ width: 8, height: 1, data }, { ...tiny, heightMm: 0.1 }));
		expect(hex).toBe("00");
	});
});

describe("rasterize size and margins (#1221)", () => {
	it("fits a canvas of another size to the label, keeping its ratio", () => {
		// 4 x 1 source into an 8 x 2 label: doubled, no padding.
		const r = rasterize(grey(4, 1, [0, 255, 0, 255]), tiny);
		expect([r.width, r.height, r.bytesPerRow]).toEqual([8, 2, 1]);
		expect(Array.from(r.data)).toEqual([0xcc, 0xcc]);
		// A square source in a wide label is centred and the rest stays white.
		const sq = rasterize(grey(2, 2, [0, 0, 0, 0]), { widthMm: 0.4, heightMm: 0.2, dpi: 254 });
		expect([sq.width, sq.height]).toEqual([4, 2]);
		expect(Array.from(sq.data)).toEqual([0x60, 0x60]);
	});

	it("a margin in mm becomes white dots all round", () => {
		// 0.1 mm is one dot: a black picture of the printable 6 x 2 dots keeps a white frame of one dot.
		const r = rasterize(grey(6, 2, Array(12).fill(0)), {
			widthMm: 0.8,
			heightMm: 0.4,
			dpi: 254,
			marginMm: 0.1,
		});
		expect(Array.from(r.data)).toEqual([0x00, 0x7e, 0x7e, 0x00]);
		expect(r.black).toBe(12);
	});

	it("takes the margin per axis", () => {
		const r = rasterize(grey(6, 2, Array(12).fill(0)), {
			widthMm: 0.8,
			heightMm: 0.2,
			dpi: 254,
			marginMm: { x: 0.1 },
		});
		expect(Array.from(r.data)).toEqual([0x7e, 0x7e]);
	});

	it("rejects a margin that leaves no room", () => {
		expect(() => rasterize(checker, { ...tiny, marginMm: 0.5 })).toThrow(PrintError);
	});
});

describe("toZplRaster threshold and dither (#1221)", () => {
	// 256 dots wide: one pixel of each grey level 0..255.
	const ramp = grey(
		256,
		1,
		Array.from({ length: 256 }, (_, i) => i)
	);
	const wide = (threshold: number, dither?: LabelOptions["dither"]) =>
		rasterize(ramp, { widthMm: 25.6, heightMm: 0.1, dpi: 254, threshold, dither });

	it("threshold 50 and 200 change the black pixels, and more threshold is never fewer", () => {
		const counts = [0, 50, 128, 200, 255].map((t) => wide(t).black);
		expect(counts).toEqual([0, 50, 128, 200, 255]);
		expect(wide(200).black).toBeGreaterThan(wide(50).black);
	});

	it("floyd-steinberg turns a mid grey into about half black dots", () => {
		const flat = grey(16, 16, Array(256).fill(128));
		const r = rasterize(flat, { widthMm: 1.6, heightMm: 1.6, dpi: 254, dither: "floyd-steinberg" });
		expect(r.black).toBeGreaterThan(96);
		expect(r.black).toBeLessThan(160);
		const plain = rasterize(flat, { widthMm: 1.6, heightMm: 1.6, dpi: 254 });
		expect(plain.black).toBe(0);
	});

	it("ordered dither keeps pure black and pure white as they are", () => {
		const dark = rasterize(grey(8, 8, Array(64).fill(0)), {
			widthMm: 0.8,
			heightMm: 0.8,
			dpi: 254,
			dither: "ordered",
		});
		const light = rasterize(grey(8, 8, Array(64).fill(255)), {
			widthMm: 0.8,
			heightMm: 0.8,
			dpi: 254,
			dither: "ordered",
		});
		expect([dark.black, light.black]).toEqual([64, 0]);
	});

	it("is deterministic: the same canvas gives the same bytes", () => {
		const a = rasterize(ramp, {
			widthMm: 25.6,
			heightMm: 0.1,
			dpi: 254,
			dither: "floyd-steinberg",
		});
		const b = rasterize(ramp, {
			widthMm: 25.6,
			heightMm: 0.1,
			dpi: 254,
			dither: "floyd-steinberg",
		});
		expect(a.hash).toBe(b.hash);
		expect(Array.from(a.data)).toEqual(Array.from(b.data));
	});
});

describe("canvas errors (#1221)", () => {
	it("a canvas tainted by a picture without CORS throws a clear error and no ZPL", () => {
		const tainted: CanvasLike = {
			width: 8,
			height: 2,
			getContext: () => ({
				getImageData: () => {
					throw new DOMException("The canvas has been tainted", "SecurityError");
				},
			}),
		};
		let error: unknown;
		let zpl = "";
		try {
			zpl = toZplRaster(tainted, tiny);
		} catch (e) {
			error = e;
		}
		expect(error).toBeInstanceOf(PrintError);
		expect((error as PrintError).code).toBe("cors");
		expect((error as PrintError).message).toContain("imagem sem CORS");
		expect(zpl).toBe("");
	});

	it("an empty canvas or one with no 2d context throws instead of printing nothing", () => {
		expect(() => toZplRaster({ width: 0, height: 0, getContext: () => null }, tiny)).toThrow(
			PrintError
		);
		expect(() => toZplRaster({ width: 8, height: 2, getContext: () => null }, tiny)).toThrow(
			PrintError
		);
		expect(() =>
			toZplRaster({ width: 2, height: 2, data: new Uint8ClampedArray(4) }, tiny)
		).toThrow(PrintError);
	});

	it("another error from the canvas is not turned into a CORS message", () => {
		const broken: CanvasLike = {
			width: 8,
			height: 2,
			getContext: () => ({
				getImageData: () => {
					throw new RangeError("out of memory");
				},
			}),
		};
		expect(() => toZplRaster(broken, tiny)).toThrow(RangeError);
	});

	it("rejects a threshold outside 0 to 255", () => {
		expect(() => toZplRaster(checker, { ...tiny, threshold: 300 })).toThrow(PrintError);
		expect(() => toZplRaster(checker, { ...tiny, threshold: -1 })).toThrow(PrintError);
	});

	it("rejects a label size that is not positive", () => {
		expect(() => toZplRaster(checker, { widthMm: 0, heightMm: 10 })).toThrow(PrintError);
		expect(() => toZplRaster(checker, { widthMm: 10, heightMm: -1 })).toThrow(PrintError);
	});
});

// A tiny PNG reader: the preview is a 1-bit greyscale PNG with stored deflate blocks.
function readPng(png: Uint8Array): { width: number; height: number; rows: number[][] } {
	const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
	expect(Array.from(png.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
	let at = 8;
	let width = 0;
	let height = 0;
	const idat: Uint8Array[] = [];
	while (at < png.length) {
		const len = view.getUint32(at);
		const type = String.fromCharCode(...png.slice(at + 4, at + 8));
		const body = png.slice(at + 8, at + 8 + len);
		if (type === "IHDR") {
			width = new DataView(body.buffer).getUint32(0);
			height = new DataView(body.buffer).getUint32(4);
			expect([body[8], body[9]]).toEqual([1, 0]);
		}
		if (type === "IDAT") idat.push(body);
		at += 12 + len;
	}
	const raw = inflateSync(Buffer.concat(idat));
	const stride = Math.ceil(width / 8) + 1;
	const rows = Array.from({ length: height }, (_, y) =>
		Array.from({ length: width }, (_, x) => (raw[y * stride + 1 + (x >> 3)] >> (7 - (x & 7))) & 1)
	);
	return { width, height, rows };
}

describe("previewLabel (#1221)", () => {
	it("the preview PNG and the ZPL come from the same raster: same hash, same pixels", () => {
		const zpl = toZplRaster(checker, tiny);
		const preview = previewLabel(checker, tiny);
		const raster = rasterize(checker, tiny);
		expect(preview.hash).toBe(raster.hash);
		expect(preview.hash).toBe(rasterHash(8, 2, raster.data));
		expect(zpl).toContain(`^FX ca-raster ${preview.hash}`);
		// Bytes decoded from the ZPL and from the PNG are the same picture.
		const hex = gfa(zpl).hex;
		const fromZpl = [0, 1].map((y) => parseInt(hex.slice(y * 2, y * 2 + 2), 16));
		const png = readPng(preview.png);
		expect([png.width, png.height]).toEqual([8, 2]);
		const fromPng = png.rows.map((row) => row.reduce((b, bit) => (b << 1) | (bit ? 0 : 1), 0));
		expect(fromPng).toEqual(fromZpl);
	});

	it("a different picture has a different hash", () => {
		const a = previewLabel(checker, tiny).hash;
		const b = previewLabel(grey(8, 2, Array(16).fill(0)), tiny).hash;
		expect(a).not.toBe(b);
	});

	it("a wide preview stays a valid PNG across stored deflate blocks", () => {
		// 799 x 1598 dots: 127,000 bytes of rows, three stored blocks.
		const big = grey(800, 1600, Array(800 * 1600).fill(0));
		const p = previewLabel(big, { widthMm: 100, heightMm: 200, dpi: 203 });
		const png = readPng(p.png);
		expect([png.width, png.height]).toEqual([799, 1598]);
		expect(png.rows.every((r) => r.every((bit) => bit === 0))).toBe(true);
	});
});

describe("canvas reading (#1221)", () => {
	it("reads the canvas through getContext('2d').getImageData over its full size", () => {
		const calls: number[][] = [];
		const c: CanvasLike = {
			width: 8,
			height: 2,
			getContext: () => ({
				getImageData: (x, y, w, h) => {
					calls.push([x, y, w, h]);
					return checker;
				},
			}),
		};
		toZplRaster(c, tiny);
		expect(calls).toEqual([[0, 0, 8, 2]]);
	});
});
