import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { built, spaApp, viteBuild } from "../_helpers/consumer";

// #2428: `/markdown` and `/chat` build without `shiki`; code blocks then render as plain text. Needs `bun run build`.

let root = "";

beforeAll(() => {
	if (built) root = spaApp("", ["shiki"]);
}, 120_000);

afterAll(() => {
	if (root) rmSync(root, { recursive: true, force: true });
});

describe.skipIf(!built)("an app without shiki (#2428)", () => {
	it.each([
		["markdown", "Markdown", "<Markdown source={'```js\\n1\\n```'} />"],
		["chat", "AgentChat", "<p>{typeof AgentChat}</p>"],
	])(
		"builds with /%s",
		async (entry, name, markup) => {
			writeFileSync(
				join(root, "src/App.svelte"),
				`<script lang="ts">\n\timport { ${name} } from "@codeatlasdev/ui/${entry}";\n</script>\n\n${markup}\n`
			);
			const r = await viteBuild(root);
			expect(r.code, r.text).toBe(0);
		},
		120_000
	);
});
