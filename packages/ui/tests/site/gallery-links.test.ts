import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ITEMS } from "../../../../site/src/lib/gallery-items.ts";

const DOCS = join(import.meta.dir, "../../../../site/src/content/docs");
const pageOf = (href: string) => {
	const slug = href
		.split("#")[0]
		.replace(/^\/docs\//, "")
		.replace(/\/$/, "");
	return [`${slug}.mdx`, `${slug}/index.mdx`].map((f) => join(DOCS, f)).find((f) => existsSync(f));
};
const demos = ITEMS.filter((i) => i.kind === "demo");

describe("the docs link of a gallery demo (#2312)", () => {
	it("opens a page that exists, at its final address", () => {
		expect(demos.filter((i) => !pageOf(i.docs)).map((i) => `${i.id} ${i.docs}`)).toEqual([]);
		expect(demos.filter((i) => !/\/(#|$)/.test(i.docs)).map((i) => i.id)).toEqual([]);
	});

	it("opens a page that shows the demo", () => {
		const wrong = demos.filter((i) => {
			const page = pageOf(i.docs);
			return !page || !readFileSync(page, "utf8").includes(`~/demos/${i.path}.svelte`);
		});
		expect(wrong.map((i) => `${i.id} ${i.path} -> ${i.docs}`)).toEqual([]);
	});
});
