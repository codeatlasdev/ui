import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { demoTitles, slugOf } from "../../../../site/src/lib/heading-ids.ts";

// Published links (the 5.2.0 CLI, skills, MCP answers and older pages) open these sections. A section
// that moved to a page of its own leaves a pointer with the same id.
const PUBLISHED: Record<string, string[]> = {
	"getting-started/accessibility": [
		"motion",
		"skip-link-and-landmarks",
		"hit-area-for-your-own-links-and-buttons",
		"guaranteed-pairs",
		"ui-detectors",
	],
	map: ["draw-a-polygon", "tooltip-and-picking", "ready-made-layers", "points"],
	"getting-started/installation": [
		"sveltekit",
		"sveltekit-3",
		"astro",
		"plain-vite",
		"verify",
		"pwa-and-seo---with-pwa",
		"lint-and-e2e-templates",
		"check-an-existing-setup-with-doctor",
		"release-channels",
	],
	"display/data-table": [
		"simple-mode",
		"controlled-mode",
		"groups",
		"orders-list",
		"5-000-rows-editable",
	],
};

it.each(Object.entries(PUBLISHED))("%s still has every published anchor", (page, anchors) => {
	const body = readFileSync(
		join(
			import.meta.dir,
			`../../../../site/src/content/docs/${page === "map" ? "map/index" : page}.mdx`
		),
		"utf8"
	).replace(/^```[\s\S]*?^```/gm, "");
	const ids = new Set([
		...[...body.matchAll(/^#{2,4} (.+)$/gm)].map((m) => slugOf(m[1] ?? "")),
		...demoTitles(body).map(slugOf),
		...[...body.matchAll(/<span id="([^"]+)"/g)].map((m) => m[1]),
	]);
	expect(anchors.filter((a) => !ids.has(a))).toEqual([]);
});
