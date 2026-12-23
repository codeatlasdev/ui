import { describe, expect, it } from "bun:test";
import { datesFromLog, isNoindex, sourcesOf } from "../../../../site/scripts/sitemap-rules.ts";

describe("sitemap rules (#2312)", () => {
	it("reads noindex from the page itself, in any attribute order", () => {
		expect(isNoindex('<meta name="robots" content="noindex,nofollow">')).toBe(true);
		expect(isNoindex('<meta content="noindex" name="robots"/>')).toBe(true);
		expect(isNoindex('<meta name="robots" content="index,follow"><p>noindex</p>')).toBe(false);
	});

	it("finds the file a page is written in, and none for a generated page", () => {
		expect(sourcesOf("/docs/inputs/button/")).toEqual([
			"site/src/content/docs/inputs/button.mdx",
			"site/src/content/docs/inputs/button/index.mdx",
		]);
		expect(sourcesOf("/docs/")).toContain("site/src/content/docs/index.mdx");
		expect(sourcesOf("/changelog/5.1.0/")).toEqual(["site/src/content/changelog/5.1.0.mdx"]);
		expect(sourcesOf("/gallery/001/")).toEqual([]);
	});

	it("dates a file by its newest commit", () => {
		const log = "@2026-12-02T10:00:00Z\n\na.mdx\nb.mdx\n\n@2026-11-01T10:00:00Z\n\na.mdx\nc.mdx\n";
		expect([...datesFromLog(log)]).toEqual([
			["a.mdx", "2026-12-02T10:00:00Z"],
			["b.mdx", "2026-12-02T10:00:00Z"],
			["c.mdx", "2026-11-01T10:00:00Z"],
		]);
	});
});
