import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { caUI } from "../../src/lib/integrations/astro/index.ts";
import { UI, buildAstro, page } from "../_helpers/astro-fixture.ts";

// #2781: a style sheet is a side effect, so a page that imports one name from the package root linked the CSS of every
// component any page of the site uses.

let app: Awaited<ReturnType<typeof buildAstro>> | undefined;
beforeAll(async () => {
	app = await buildAstro(
		{
			"ui.ts": `export { Badge } from ${UI};`,
			"Save.svelte": `<script>import { Button, toast } from ${UI};</script><Button onclick={() => toast.success("ok")}>Save</Button>`,
			"Toasts.svelte": `<script>import { Toaster, toast } from ${UI}; toast.info("a");</script><Toaster />`,
			"pages/index.astro": page(
				`import { Badge } from "../ui.ts";\nimport Save from "../Save.svelte";\nimport Toasts from "../Toasts.svelte";`,
				`<Badge label="new" /><Save client:load /><Toasts client:load />`
			),
			"pages/other.astro": page(
				`import { Kanban, Slider } from ${UI};`,
				'<Kanban columns={[]} /><Slider label="Volume" />'
			),
		},
		[caUI({}, { styles: "used" })]
	);
}, 120_000);
afterAll(() => app?.remove());

const dist = (path: string) => readFileSync(join(app?.dist ?? "", path), "utf8");
/** Every rule the page loads: its linked files and its `<style>` tags. */
const css = (page: string) => {
	const html = dist(page);
	const files = [...html.matchAll(/href="\/([^"]+\.css)"/g)].map((m) => dist(m[1]));
	return [
		...files,
		...[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]),
	].join("\n");
};

describe('caUI(theme, { styles: "used" }) (#2781)', () => {
	it("links the style sheets of the components the page imports, and no other", () => {
		for (const used of [".ca-btn", ".ca-badge", ".ca-toast"])
			expect(css("index.html")).toContain(used);
		for (const other of [".ca-kanban", ".ca-slider"]) {
			expect(css("index.html")).not.toContain(other);
			expect(css("other/index.html")).toContain(other);
		}
	});

	it("keeps one toast store for the two islands that import it", () => {
		const scripts = readdirSync(join(app?.dist ?? "", "_astro")).filter((f) => f.endsWith(".js"));
		const stores = scripts.filter((f) => /\bsetPageHidden:/.test(dist(`_astro/${f}`)));
		expect(dist("index.html")).toContain("ca-btn");
		expect(stores).toHaveLength(1);
	});
});
