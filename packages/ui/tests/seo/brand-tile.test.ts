import { afterAll, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { type BrandInput, defineBrand } from "../../src/lib/brand-model.js";
import { brandUrls, generateBrand } from "../../src/lib/integrations/brand.js";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

const input: BrandInput = {
	name: "T",
	mark: { viewBox: "0 0 32 32", glyphs: [{ d: "M8 8h16v16H8z", role: "letter", order: 0 }] },
	canvas: { light: "#ffffff", dark: "#0b0b0b" },
};
const tile = { background: "#112233", ink: "#eeddcc" };

/** `[top-left, centre]` pixels of an RGBA png, as `#rrggbb`. */
function pixels(png: Buffer) {
	const width = png.readUInt32BE(16);
	const idat: Buffer[] = [];
	for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12)
		if (png.toString("latin1", at + 4, at + 8) === "IDAT")
			idat.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
	const raw = inflateSync(Buffer.concat(idat));
	const stride = width * 4;
	const rows = Buffer.alloc(stride * width);
	for (let y = 0; y < width; y++)
		for (let x = 0; x < stride; x++) {
			const a = x >= 4 ? rows[y * stride + x - 4] : 0;
			const b = y ? rows[(y - 1) * stride + x] : 0;
			const c = x >= 4 && y ? rows[(y - 1) * stride + x - 4] : 0;
			const p = a + b - c;
			const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
			const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
			const predict = [0, a, b, (a + b) >> 1, paeth][raw[y * (stride + 1)]];
			rows[y * stride + x] = raw[y * (stride + 1) + 1 + x] + predict;
		}
	const at = (i: number) => `#${rows.subarray(i, i + 3).toString("hex")}`;
	return [at(0), at((width / 2) * stride + (width / 2) * 4)];
}

async function build(brand: BrandInput) {
	const outDir = tmpDir("brand-tile-");
	const assets = await generateBrand({ brand: defineBrand(brand), theme: {}, outDir });
	const read = (name: string) => readFileSync(join(outDir, `${name}.${assets.hash}.png`));
	const file = (name: string, ext: string) =>
		readFileSync(join(outDir, `${name}.${assets.hash}.${ext}`), "utf8");
	return { hash: assets.hash, read, file };
}

describe("brand tile colours (#2402)", () => {
	it("fills the opaque app icons; theme-color and favicon stay on the canvas", async () => {
		const plain = await build(input);
		const tiled = await build({ ...input, tile });
		for (const name of ["apple-touch-icon", "icon-192", "icon-512", "maskable-512"]) {
			expect(pixels(tiled.read(name))).toEqual(["#112233", "#eeddcc"]);
			expect(pixels(plain.read(name))[0]).toBe("#ffffff");
		}
		expect(tiled.file("manifest", "webmanifest").replaceAll(tiled.hash, "")).toBe(
			plain.file("manifest", "webmanifest").replaceAll(plain.hash, "")
		);
		expect(tiled.file("favicon", "svg").replaceAll(tiled.hash, "")).toBe(
			plain.file("favicon", "svg").replaceAll(plain.hash, "")
		);
		expect(tiled.read("favicon-32")).toEqual(plain.read("favicon-32"));
	});

	it("renames the files when a tile colour changes, and only then", () => {
		const hash = (t: BrandInput["tile"]) =>
			brandUrls({ brand: defineBrand({ ...input, tile: t }), theme: {} }).hash;
		expect(hash(tile)).not.toBe(hash(undefined));
		expect(hash({ ...tile, spark: "#ff0000" })).not.toBe(hash(tile));
		expect(hash({})).toBe(hash(undefined));
	});

	it("rejects a tile colour that is not hex", () => {
		expect(() => defineBrand({ ...input, tile: { background: "navy" } })).toThrow(
			/tile.background/
		);
	});
});
