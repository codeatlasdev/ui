import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	brandMarkSvg,
	checkBrandParity,
	defineBrand,
	rankGlyphs,
} from "../../src/lib/brand-model.js";
import {
	brandUrls,
	generateBrand,
	IOS_STARTUP_SIZES,
	renderMark,
	startupImagePlan,
	startupImageSvg,
} from "../../src/lib/integrations/brand.js";
import { themeScript } from "../../src/lib/integrations/head/theme-script.js";
import { iconLinks } from "../../src/lib/seo/index.js";
import { defineTheme, themeCSS } from "../../src/lib/theme/define.js";
import { cleanTmp, tmpDir } from "../_helpers/tmp";
import { brand, brandInput } from "./brand-fixture";

afterAll(cleanTmp);

const paths = (svg: string) => [...svg.matchAll(/<path\b[^>]*>/g)].map((m) => m[0]);
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

describe("defineBrand", () => {
	it("defaults tone by role, normalises canvas", () => {
		expect(brand.mark.glyphs).toHaveLength(7);
		expect(brand.mark.glyphs.map((g) => g.tone)).toEqual([
			"ink",
			"ink",
			"spark",
			"spark",
			"spark",
			"spark",
			"spark",
		]);
		expect(brand.canvas).toEqual({ light: "#f4ede2", dark: "#100e0c" });
		expect(brand.tile).toEqual({ inset: 0.14, maskableInset: 0.2 });
	});

	it("rejects bad input, naming the field", () => {
		const mark = brandInput.mark;
		const bad = (patch: object) => () => defineBrand({ ...brandInput, ...patch });
		expect(bad({ mark: { ...mark, viewBox: "0 0 0 10" } })).toThrow(/mark\.viewBox/);
		expect(bad({ mark: { ...mark, glyphs: [] } })).toThrow(/at least one glyph/);
		expect(
			bad({ mark: { ...mark, glyphs: [{ d: "M0 0", role: "dot" as "bar", order: 0 }] } })
		).toThrow(/glyphs\[0\]\.role/);
		expect(
			bad({
				mark: {
					...mark,
					glyphs: [
						{ d: "M0 0", role: "bar", order: 0 },
						{ d: "M1 1", role: "bar", order: 0 },
					],
				},
			})
		).toThrow(/repeats order 0/);
		expect(bad({ mark: { ...mark, glyphs: [{ d: "<script>", role: "bar", order: 0 }] } })).toThrow(
			/SVG path data/
		);
		expect(bad({ canvas: { light: "red", dark: "#000" } })).toThrow(/canvas\.light/);
		expect(bad({ tile: { inset: 0.6 } })).toThrow(/tile\.inset/);
	});

	it("ranks glyphs by order within a role", () => {
		const reversed = defineBrand({
			...brandInput,
			mark: {
				...brandInput.mark,
				glyphs: [
					{ d: "M0 0h1v1z", role: "bar", order: 1 },
					{ d: "M2 0h1v1z", role: "bar", order: 0 },
				],
			},
		});
		const ranked = rankGlyphs(reversed);
		expect(ranked.map((g) => [g.order, g.rank, g.last])).toEqual([
			[1, 1, true],
			[0, 0, false],
		]);
	});
});

describe("mark svg and parity", () => {
	it("draws declared d, fill-rule, data-role, data-order", () => {
		const svg = renderMark(brandMarkSvg(brand), brand.colors.light as never);
		const found = paths(svg);
		expect(found).toHaveLength(7);
		for (const [i, g] of brand.mark.glyphs.entries()) {
			expect(attr(found[i], "d")).toBe(g.d);
			expect(attr(found[i], "fill-rule")).toBe(g.fillRule);
			expect(attr(found[i], "data-role")).toBe(g.role);
			expect(attr(found[i], "data-order")).toBe(String(g.order));
		}
		expect(checkBrandParity(brand, svg)).toEqual([]);
	});

	it("fails on divergent, missing, extra or fill-rule paths", () => {
		const svg = brandMarkSvg(brand);
		const d0 = brand.mark.glyphs[0].d;
		expect(checkBrandParity(brand, svg.replace(d0, "M1 1h30v60H1z"))).toEqual([
			"glyph 0 (letter 0): d differs",
		]);
		expect(checkBrandParity(brand, svg.replace(' fill-rule="evenodd"', ""))).toEqual([
			"glyph 0 (letter 0): fill-rule is unset, declared evenodd",
		]);
		expect(checkBrandParity(brand, svg.replace("</svg>", '<path d="M0 0"/></svg>'))).toEqual([
			"path 7 is not declared",
		]);
		const fewer = paths(svg).slice(0, 6).join("");
		expect(checkBrandParity(brand, `<svg>${fewer}</svg>`)).toEqual(["glyph 6 (bar 4) is missing"]);
	});
});

describe("generateBrand from a definition", () => {
	const theme = { canvas: brand.canvas };
	const run = async (pwa?: object, over: object = {}) => {
		const root = tmpDir("brand-def-");
		const outDir = join(root, "public", "brand");
		const assets = await generateBrand({ brand, theme, outDir, pwa, ...over });
		return { assets, outDir, root: join(root, "public") };
	};

	it("writes 192/512/maskable and a matching favicon", async () => {
		const { assets, outDir } = await run();
		const files = readdirSync(outDir);
		for (const name of [
			`icon-192.${assets.hash}.png`,
			`icon-512.${assets.hash}.png`,
			`maskable-512.${assets.hash}.png`,
		])
			expect(files).toContain(name);
		const favicon = readFileSync(join(outDir, `favicon.${assets.hash}.svg`), "utf8");
		expect(checkBrandParity(brand, favicon)).toEqual([]);
		const manifest = JSON.parse(
			readFileSync(join(outDir, `manifest.${assets.hash}.webmanifest`), "utf8")
		);
		expect(manifest.name).toBe("Acme");
		expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual([
			"192x192",
			"512x512",
			"512x512",
		]);
	});

	it("manifest colors follow the canvas of the default scheme", async () => {
		const dark = await run(undefined, { theme: { ...theme, defaultScheme: "dark" } });
		const m = JSON.parse(
			readFileSync(join(dark.outDir, `manifest.${dark.assets.hash}.webmanifest`), "utf8")
		);
		expect(m.theme_color).toBe("#100e0c");
		expect(m.background_color).toBe("#100e0c");
		const light = await run(undefined, { theme: { ...theme, defaultScheme: "light" } });
		const l = JSON.parse(
			readFileSync(join(light.outDir, `manifest.${light.assets.hash}.webmanifest`), "utf8")
		);
		expect(l.theme_color).toBe("#f4ede2");
	});

	it("geometry or tile change renames the icons", () => {
		const base = brandUrls({ brand, theme }).hash;
		const moved = defineBrand({
			...brandInput,
			mark: {
				...brandInput.mark,
				glyphs: [
					{ ...brandInput.mark.glyphs[0], d: "M1 1h30v60H1z" },
					...brandInput.mark.glyphs.slice(1),
				],
			},
		});
		expect(brandUrls({ brand: moved, theme }).hash).not.toBe(base);
		expect(
			brandUrls({ brand: defineBrand({ ...brandInput, tile: { inset: 0.1 } }), theme }).hash
		).not.toBe(base);
		expect(brandUrls({ brand, theme }).hash).toBe(base);
	});

	it("needs exactly one of mark and brand", () => {
		expect(() => brandUrls({ theme })).toThrow(/mark.*brand/);
		expect(() => brandUrls({ theme, brand, mark: "<svg/>" })).toThrow(/mark.*brand/);
	});

	it("44 startup links come from the plan, one per size and scheme, with the media", () => {
		expect(IOS_STARTUP_SIZES).toHaveLength(22);
		const { startup = [], hash } = brandUrls({ brand, theme, pwa: { startupImages: true } });
		expect(startup).toHaveLength(44);
		const plan = startupImagePlan(hash, (n) => `/brand/${n}`);
		expect(startup).toEqual(plan.map(({ href, media }) => ({ href, media })));
		expect(new Set(plan.map((e) => e.name)).size).toBe(44);
		for (const scheme of ["light", "dark"])
			for (const [w, h, r] of IOS_STARTUP_SIZES) {
				const media = `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait) and (prefers-color-scheme: ${scheme})`;
				const hit = plan.filter((e) => e.media === media);
				expect(hit).toHaveLength(1);
				expect([hit[0].pixelWidth, hit[0].pixelHeight]).toEqual([w * r, h * r]);
				expect(hit[0].name).toBe(`startup-${w}x${h}-${r}x-${scheme}.${hash}.png`);
			}
		const html = iconLinks({ favicon: "/f.svg", startup });
		expect(html.match(/rel="apple-touch-startup-image"/g)).toHaveLength(44);
		expect(html).toContain('media="(device-width: 1032px)');
		expect(brandUrls({ brand, theme }).startup).toBeUndefined();
	});

	it("a startup image is the canvas color with the mark centred, at its pixel size", async () => {
		const { Resvg } = await import("@resvg/resvg-js");
		const plan = startupImagePlan("h", (n) => n);
		const smallest = plan.filter((e) => e.width === 320 && e.height === 568);
		expect(smallest.map((e) => e.scheme)).toEqual(["light", "dark"]);
		for (const e of smallest) {
			const rendered = renderMark(brandMarkSvg(brand), brand.colors[e.scheme] as never);
			const svg = startupImageSvg(rendered, e.pixelWidth, e.pixelHeight, brand.canvas[e.scheme]);
			const img = new Resvg(svg, { fitTo: { mode: "width", value: e.pixelWidth } }).render();
			expect([img.width, img.height]).toEqual([640, 1136]);
			const px = (x: number, y: number) =>
				[...img.pixels.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3)]
					.map((v) => v.toString(16).padStart(2, "0"))
					.join("");
			expect(`#${px(2, 2)}`).toBe(brand.canvas[e.scheme]);
			expect(`#${px(2, img.height - 3)}`).toBe(brand.canvas[e.scheme]);
			const centre = px(img.width / 2, Math.round(img.height / 2));
			expect(`#${centre}`).not.toBe(brand.canvas[e.scheme]);
		}
	});

	it("has the 6 sizes the audit found missing", () => {
		const has = (w: number, h: number, r: number) =>
			IOS_STARTUP_SIZES.some((s) => s[0] === w && s[1] === h && s[2] === r);
		for (const t of [
			[320, 568, 2],
			[414, 896, 3],
			[420, 912, 3],
			[744, 1133, 2],
			[834, 1210, 2],
			[1032, 1376, 2],
		])
			expect(has(t[0], t[1], t[2]), t.join("x")).toBe(true);
	});

	it("monochrome icon and root apple-touch-icon.png", async () => {
		const { assets, outDir, root } = await run({ monochrome: true, rootAliases: true });
		const m = JSON.parse(readFileSync(join(outDir, `manifest.${assets.hash}.webmanifest`), "utf8"));
		expect(m.icons.find((i: { purpose?: string }) => i.purpose === "monochrome")?.src).toBe(
			assets.monochrome512
		);
		expect(existsSync(join(outDir, `monochrome-512.${assets.hash}.png`))).toBe(true);
		expect(existsSync(join(root, "apple-touch-icon.png"))).toBe(true);
		expect(existsSync(join(root, "apple-touch-icon-precomposed.png"))).toBe(true);
	});

	it("without pwa nothing extra is written", async () => {
		const { assets, outDir } = await run();
		expect(assets.startup).toBeUndefined();
		expect(assets.monochrome512).toBeUndefined();
		expect(readdirSync(outDir)).toHaveLength(8);
	});
});

describe("canvas in the theme", () => {
	it("is theme-color and splash background, both schemes", () => {
		const t = defineTheme({ canvas: brand.canvas });
		for (const c of Object.values(t.themeColor)) expect(c).toEqual(brand.canvas);
		const css = themeCSS(t);
		expect(css).toContain("--ca-canvas: #f4ede2");
		expect(css).toContain("--ca-canvas: #100e0c");
		const script = themeScript(t);
		expect(script).toContain("#f4ede2");
		expect(script).toContain("#100e0c");
	});

	it("changes nothing without a canvas", () => {
		expect(themeCSS(defineTheme())).not.toContain("--ca-canvas");
		expect(() => defineTheme({ canvas: { light: "red" as never, dark: "#000000" } })).toThrow(
			/canvas\.light/
		);
	});
});
