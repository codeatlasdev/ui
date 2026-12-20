import { describe, expect, it } from "bun:test";
import {
	IMAGE_WIDTHS,
	imageSrcset,
	imageVariantUrl,
	placeholderBackground,
} from "../../src/lib/utils/image.ts";

// #1148: the srcset is generated from one source path and a list of widths.
describe("imageVariantUrl (#1148)", () => {
	it("puts the width before the extension and swaps the format", () => {
		expect(imageVariantUrl("/img/hero.jpg", 640)).toBe("/img/hero-640.jpg");
		expect(imageVariantUrl("/img/hero.jpg", 640, "avif")).toBe("/img/hero-640.avif");
		expect(imageVariantUrl("https://cdn.test/a.b/hero.PNG?v=2#x", 320, "webp")).toBe(
			"https://cdn.test/a.b/hero-320.webp?v=2#x"
		);
	});

	it("handles a source without extension", () => {
		expect(imageVariantUrl("/img/hero", 320)).toBe("/img/hero-320");
		expect(imageVariantUrl("/img/hero", 320, "webp")).toBe("/img/hero-320.webp");
	});
});

describe("imageSrcset (#1148)", () => {
	it("defaults to 320, 640 and 960", () => {
		expect([...IMAGE_WIDTHS]).toEqual([320, 640, 960]);
		expect(imageSrcset("/a.jpg", undefined, "avif")).toBe(
			"/a-320.avif 320w, /a-640.avif 640w, /a-960.avif 960w"
		);
	});

	it("keeps the source format without one, sorts and drops bad widths", () => {
		expect(imageSrcset("/a.jpg", [960, 480, 480, 0, -1, Number.NaN])).toBe(
			"/a-480.jpg 480w, /a-960.jpg 960w"
		);
	});

	it("takes a custom variant url builder", () => {
		const v = (src: string, w: number, f?: string) => `${src}?w=${w}&f=${f ?? "orig"}`;
		expect(imageSrcset("/a", [100], "webp", v)).toBe("/a?w=100&f=webp 100w");
	});
});

describe("placeholderBackground (#1148)", () => {
	it("keeps a colour as is", () => {
		expect(placeholderBackground("#ccd")).toBe("#ccd");
		expect(placeholderBackground("oklch(0.9 0.02 250)")).toBe("oklch(0.9 0.02 250)");
	});

	it("turns an image url into a covering background and escapes quotes", () => {
		expect(placeholderBackground("data:image/gif;base64,R0l")).toBe(
			'url("data:image/gif;base64,R0l") center / cover no-repeat'
		);
		expect(placeholderBackground('/a"b.jpg')).toBe('url("/a%22b.jpg") center / cover no-repeat');
	});
});
