import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import mdx from "../../../../site/node_modules/@astrojs/mdx/dist/index.js";
import svelte from "../../../../site/node_modules/@astrojs/svelte/dist/index.js";
import { build } from "../../../../site/node_modules/astro/dist/core/index.js";
import { caUI } from "../../src/lib/integrations/astro/index.ts";

// #2771: Astro makes the module a component is imported from the entry of its island, and an entry keeps every export:
// one `<CopyButton client:load>` from the package root sent 1.2 MB of JavaScript to every page of the app.

const ROOT = join(import.meta.dir, "../../../..");
const UI = JSON.stringify(join(ROOT, "packages/ui/src/lib/index.ts"));
const page = (imports: string, body: string) =>
	`---\n${imports}\n---\n<html lang="en"><head><title>x</title></head><body>${body}</body></html>\n`;

let root = "";

beforeAll(async () => {
	root = mkdtempSync(join(ROOT, "site/.astro-fixture-"));
	mkdirSync(join(root, "src/pages"), { recursive: true });
	const write = (file: string, text: string) => writeFileSync(join(root, "src", file), text);
	write("Local.svelte", `<script>import { Button } from ${UI};</script><Button>Oi</Button>`);
	write("pages/local.astro", page(`import Local from "../Local.svelte";`, "<Local client:load />"));
	write(
		"pages/root.astro",
		page(
			`import { CopyButton, Kbd as Key } from ${UI};\nconst sample = 'import { Button } from "@codeatlasdev/ui";';`,
			`<pre>{sample}</pre><CopyButton client:load value="a" label="Copy" /><Key client:visible keys={["K"]} />`
		)
	);
	write(
		"pages/only.astro",
		page(
			`import { CopyButton } from ${UI};`,
			`<CopyButton client:only="svelte" value="a" label="b" />`
		)
	);
	write(
		"pages/doc.mdx",
		`import { CopyButton } from ${UI};\n\n<CopyButton client:load value="a" label="b" />\n`
	);
	await build({
		root,
		logLevel: "silent",
		devToolbar: { enabled: false },
		integrations: [svelte(), mdx(), caUI({})],
	});
}, 120_000);

afterAll(() => {
	if (root) rmSync(root, { recursive: true, force: true });
});

const html = (name: string) => readFileSync(join(root, "dist", name, "index.html"), "utf8");
const islands = (name: string) =>
	[...html(name).matchAll(/component-url="([^"]+)"[^>]*component-export="([^"]+)"/g)].map((m) => ({
		url: m[1],
		name: m[2],
	}));

/** Bytes of JavaScript the islands of a page load: their files and everything those import. */
function weight(name: string): number {
	const dist = join(root, "dist");
	const seen = new Set<string>();
	const queue = islands(name).map((i) => join(dist, i.url));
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
