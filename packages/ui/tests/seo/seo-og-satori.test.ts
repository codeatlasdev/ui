import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import {
	h,
	type OgFont,
	ogCardTemplate,
	ogTags,
	renderOgCard,
} from "../../src/lib/seo/og-satori.js";
import { seoTags } from "../../src/lib/seo/tags.js";

const require = createRequire(import.meta.url);
const font = (weight: 400 | 700): OgFont => ({
	name: "Inter",
	weight,
	data: readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff`)),
});
const fonts = [font(400), font(700)];
const colors = { ink: "#101418", spark: "#d97706", surface: "#fafaf9" };
const card = (title: string, description?: string) =>
	renderOgCard({
		fonts,
		template: ogCardTemplate({ title, description, siteName: "Acme", colors }),
	});

/** PNG header: signature, then IHDR width/height as big-endian u32. */
const size = (png: Uint8Array) => {
	const v = new DataView(png.buffer, png.byteOffset);
	return { sig: [...png.slice(0, 8)], width: v.getUint32(16), height: v.getUint32(20) };
};

describe("renderOgCard", () => {
	it("renders a 1200x630 PNG with the embedded font", async () => {
		const png = await card("Hello world", "A short description.");
		expect(size(png)).toEqual({ sig: [137, 80, 78, 71, 13, 10, 26, 10], width: 1200, height: 630 });
		// Text really is drawn: the card differs from the same card without a title.
		expect(Buffer.from(png).equals(Buffer.from(await card("", "A short description.")))).toBe(
			false
		);
	});

	it("honours width and height", async () => {
		const png = await renderOgCard({
			fonts,
			width: 600,
			height: 315,
			template: ogCardTemplate({ title: "Small", siteName: "Acme", colors }),
		});
		expect(size(png)).toMatchObject({ width: 600, height: 315 });
	});

	it("clips long text to a 2-line title and a 3-line description instead of overflowing", async () => {
		const words = (n: number) => "Palavra ".repeat(n);
		const title = (n: number) => card(words(n), "Desc");
		const description = (n: number) => card("Titulo", words(n));
		// Past the clamp the visible card no longer depends on the text length...
		expect(Buffer.from(await title(20)).equals(Buffer.from(await title(60)))).toBe(true);
		expect(Buffer.from(await description(30)).equals(Buffer.from(await description(90)))).toBe(
			true
		);
		// ...and below it, it does.
		expect(Buffer.from(await title(1)).equals(Buffer.from(await title(20)))).toBe(false);
		expect(Buffer.from(await description(1)).equals(Buffer.from(await description(30)))).toBe(
			false
		);
	});

	it("throws an explicit error when there is no font to embed", async () => {
		await expect(
			renderOgCard({ fonts: [], template: ogCardTemplate({ title: "x", siteName: "a", colors }) })
		).rejects.toThrow(/renderOgCard: pass at least one font/);
	});

	it("throws an explicit dependency error without satori or resvg", async () => {
		for (const missing of ["satori", "@resvg/resvg-js"]) {
			const load = async (name: string) => {
				if (name === missing) throw new Error(`Cannot find package '${name}'`);
				return import(name);
			};
			await expect(
				renderOgCard({
					fonts,
					load,
					template: ogCardTemplate({ title: "x", siteName: "a", colors }),
				})
			).rejects.toThrow(new RegExp(`optional peer dependency "${missing}": install it`));
		}
	});

	it("builds nodes with h()", () => {
		expect(h("div", { style: { display: "flex" } }, "a", h("span", null, "b"))).toEqual({
			type: "div",
			props: {
				style: { display: "flex" },
				children: ["a", { type: "span", props: { children: "b" } }],
			},
		});
	});
});

describe("ogTags", () => {
	it("gives <Seo og> an absolute https image, 1200x630 by default, that seoTags turns into og:image and twitter:image", () => {
		const og = ogTags({ url: "https://acme.test/og/home.png", alt: "Acme home" });
		expect(og).toEqual({
			image: "https://acme.test/og/home.png",
			imageType: "image/png",
			imageWidth: 1200,
			imageHeight: 630,
			imageAlt: "Acme home",
		});
		const { tags } = seoTags({ title: "t", canonical: "https://acme.test/", og });
		const get = (k: string) => tags.find((t) => t.attrs.property === k || t.attrs.name === k);
		expect(get("og:image")?.attrs.content).toBe("https://acme.test/og/home.png");
		expect(get("twitter:image")?.attrs.content).toBe("https://acme.test/og/home.png");
	});

	it.each([
		["http://acme.test/a.png"],
		["/og/a.png"],
		["//acme.test/a.png"],
		["data:image/png;base64,AAAA"],
		["https://"],
		[""],
	])("rejects %p as an og:image", (url) => {
		expect(() => ogTags({ url })).toThrow(/og:image.*absolute https/i);
	});
});
