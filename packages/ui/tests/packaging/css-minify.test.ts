import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

// Vite 8 minifies CSS with Lightning CSS. When `backdrop-filter` is declared BEFORE
// `-webkit-backdrop-filter`, it drops the standard property and every glass surface
// loses its blur in consumers' production builds (dev looks fine). Declare the prefixed
// one first. This test runs the real minifier over the package's own glass CSS.
const require = createRequire(import.meta.url);
const vite = require.resolve("vite");
// Resolved through vite so the test uses the exact minifier version consumers get.
interface LightningCss {
	transform(o: {
		filename: string;
		code: Buffer;
		minify: boolean;
		targets?: Record<string, number>;
	}): { code: Buffer };
}
const { transform }: LightningCss = require(require.resolve("lightningcss", { paths: [vite] }));

const minify = (
	code: string,
	targets: Record<string, number> | undefined = { safari: 15 << 16, chrome: 100 << 16 }
) =>
	transform({ filename: "x.css", code: Buffer.from(code), minify: true, targets }).code.toString();

describe("glass CSS survives production minification", () => {
	it("keeps the standard backdrop-filter in materials.css", () => {
		const css = readFileSync(
			new URL("../../src/lib/styles/materials.css", import.meta.url),
			"utf8"
		);
		const out = minify(css);
		const rule = out.match(/\.glass-regular\{[^}]*\}/)?.[0] ?? "";
		expect(rule).toContain("-webkit-backdrop-filter:");
		expect(rule).toMatch(/[;{]backdrop-filter:/);
	});
});

// #1838: with no targets, or Chromium-only ones, Lightning CSS folds `animation-timeline` into the `animation`
// shorthand (`animation: linear both x scroll(root)`), which no browser parses: the whole animation is dropped, so the
// overlay header stays solid. Astro builds with `target: "esnext"`, so every Astro site hit it. Longhands are not folded.
describe("scroll-driven animations survive production minification (#1838)", () => {
	const dir = new URL("../../src/lib/styles/", import.meta.url);
	const timelines = (css: string) => css.match(/[;{]\s*animation-timeline:/g)?.length ?? 0;
	const sheets = readdirSync(dir)
		.filter((f) => f.endsWith(".css"))
		.sort() // readdir order is the disk's: alphabetical on macOS, not on Linux
		.map((f) => [f, readFileSync(new URL(f, dir), "utf8")] as const)
		.filter(([, css]) => timelines(css) > 0);

	it("keeps every animation-timeline a declaration of its own", () => {
		expect(sheets.map(([f]) => f)).toEqual(["static-reveal.css", "static.css", "utilities.css"]);
		const chromium = { chrome: 130 << 16 };
		for (const [file, css] of sheets)
			for (const [name, targets] of [
				["no targets", {}],
				["Chromium only", chromium],
			] as const)
				expect(`${file}, ${name}: ${timelines(minify(css, targets))}`).toBe(
					`${file}, ${name}: ${timelines(css)}`
				);
	});
});
