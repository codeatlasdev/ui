import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import mdx from "../../../../site/node_modules/@astrojs/mdx/dist/index.js";
import { caUI } from "../../src/lib/integrations/astro/index.ts";
import { UI, buildAstro, page } from "../_helpers/astro-fixture.ts";

// #2771: Astro makes the module a component is imported from the entry of its island, and an entry keeps every export:
// one `<CopyButton client:load>` from the package root sent 1.2 MB of JavaScript to every page of the app.

let app: Awaited<ReturnType<typeof buildAstro>> | undefined;
beforeAll(async () => {
	app = await buildAstro(
		{
			"Local.svelte": `<script>import { Button } from ${UI};</script><Button>Oi</Button>`,
			"pages/local.astro": page(`import Local from "../Local.svelte";`, "<Local client:load />"),
			"pages/root.astro": page(
				`import { CopyButton, Kbd as Key } from ${UI};\nconst sample = 'import { Button } from "@codeatlasdev/ui";';`,
				`<pre>{sample}</pre><CopyButton client:load value="a" label="Copy" /><Key client:visible keys={["K"]} />`
			),
			"pages/only.astro": page(
				`import { CopyButton } from ${UI};`,
				`<CopyButton client:only="svelte" value="a" label="b" />`
			),
			"pages/doc.mdx": `import { CopyButton } from ${UI};\n\n<CopyButton client:load value="a" label="b" />\n`,
		},
		[mdx(), caUI({})]
	);
}, 120_000);
afterAll(() => app?.remove());

const dist = () => app?.dist ?? "";
const html = (name: string) => readFileSync(join(dist(), name, "index.html"), "utf8");
const islands = (name: string) =>
	[...html(name).matchAll(/component-url="([^"]+)"[^>]*component-export="([^"]+)"/g)].map((m) => ({
		url: m[1],
		name: m[2],
	}));

/** Bytes of JavaScript the islands of a page load: their files and everything those import. */
function weight(name: string): number {
	const seen = new Set<string>();
	const queue = islands(name).map((i) => join(dist(), i.url));
	for (let file = queue.pop(); file; file = queue.pop()) {
		if (seen.has(file) || !existsSync(file)) continue;
		seen.add(file);
		for (const m of readFileSync(file, "utf8").matchAll(/(?:from|import)\s*["'](\.[^"']+)["']/g))
			queue.push(resolve(dirname(file), m[1]));
	}
	return [...seen].reduce((sum, file) => sum + readFileSync(file).length, 0);
}

describe("an island imported from the package root (#2771)", () => {
	it("loads its own component, not the package", () => {
		for (const name of ["root", "only", "doc"]) {
			expect(islands(name).length).toBeGreaterThan(0);
			expect(weight(name)).toBeGreaterThan(1_000);
			expect(weight(name)).toBeLessThan(200_000);
		}
	});

	it("leaves the islands of other pages alone", () => {
		expect(weight("local")).toBeGreaterThan(1_000);
		expect(weight("local")).toBeLessThan(200_000);
	});

	it("keeps each component and the code a page shows", () => {
		expect(new Set(islands("root").map((i) => i.url)).size).toBe(2);
		expect(html("root")).toMatch(
			/<pre>import \{ Button \} from ("|&quot;)@codeatlasdev\/ui\1;<\/pre>/
		);
	});
});
