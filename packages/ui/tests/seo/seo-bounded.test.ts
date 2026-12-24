import { describe, expect, test } from "bun:test";
import { sitemap } from "../../src/lib/seo/feeds.js";
import { seoTags } from "../../src/lib/seo/tags.js";
import { evalColor } from "../../src/lib/utils/css-color-mix.js";
import { readableOn } from "../../src/lib/utils/css-color.js";

describe("patterns do not backtrack over long runs", () => {
	const under = (ms: number, run: () => unknown) => {
		const from = performance.now();
		run();
		expect(performance.now() - from).toBeLessThan(ms);
	};

	test("title separators and trailing slashes", () => {
		const gap = " ".repeat(100_000);
		under(1000, () => seoTags({ title: "t", titleTemplate: `%s a${gap}b` }));
		under(1000, () => sitemap([], { name: "s", site: `a${"/".repeat(100_000)}b` }));
		expect(seoTags({ title: "Acme", titleTemplate: "%s · Acme" }).title).toBe("Acme");
		expect(sitemap([], { name: "s", site: "https://a.test//" })[0].loc).toBe(
			"https://a.test/s.xml"
		);
	});

	test("colors", () => {
		const digits = "1".repeat(50_000);
		under(1000, () => readableOn(`oklch(${digits}`));
		under(1000, () => evalColor(`color-mix(in srgb, ${digits}, red)`));
		under(1000, () => evalColor(`color-mix(in srgb, a${" ".repeat(50_000)}b, red)`));
		expect(evalColor("color-mix(in srgb, white 25%, black)")?.rgb[0]).toBeCloseTo(0.25);
		expect(evalColor("constructor")).toBeNull();
	});
});
