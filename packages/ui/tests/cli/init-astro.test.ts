import { afterAll, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { init } from "../../src/cli/init.ts";
import { project } from "../_helpers/project";
import { cleanTmp } from "../_helpers/tmp";

afterAll(cleanTmp);

// #2797: `init` exited 1 on the config of Astro's own minimal template.
const run = (config: string) => {
	const root = project({
		"package.json": JSON.stringify({ dependencies: { astro: "^7.0.0" } }),
		"astro.config.mjs": config,
	});
	const lines: string[] = [];
	const ok = init(root, { write: true, log: (l) => lines.push(l) });
	const out = readFileSync(join(root, "astro.config.mjs"), "utf8");
	return { ok, out, log: lines.join("\n") };
};
const HEAD = `// @ts-check\nimport { defineConfig } from "astro/config";\n\n// https://astro.build/config\n`;
/** The object passed to defineConfig, evaluated: proves the file is still valid. */
const configOf = (out: string) => {
	const body = new Bun.Transpiler({ loader: "js" }).transformSync(out);
	const code = body.replace(/^import .*$/gm, "").replace("export default", "return");
	return new Function("defineConfig", "caUI", "svelte", "theme", code)(
		(c: object) => c,
		() => "caUI",
		() => "svelte",
		{}
	) as Record<string, unknown>;
};

describe("init on an Astro config with no integrations (#2797)", () => {
	for (const [name, object] of [
		["an empty object", "{}"],
		["only comments", "{\n\t// add options here\n\t/* integrations: [] */\n}"],
		["other keys", '{\n\tsite: "https://example.com", // the site\n}'],
	])
		it(`adds the array: ${name}`, () => {
			const r = run(`${HEAD}export default defineConfig(${object});\n`);
			expect(r.ok).toBe(true);
			expect(configOf(r.out).integrations).toEqual(["caUI", "svelte"]);
			if (object.includes("site")) expect(configOf(r.out).site).toBe("https://example.com");
		});

	it("says what the layout it creates is for", () => {
		expect(run(`${HEAD}export default defineConfig({});\n`).log).toContain(
			'import Base from "../layouts/Base.astro"'
		);
	});

	for (const [name, config] of [
		["a spread may carry integrations", "export default defineConfig({ ...base });"],
		["integrations held elsewhere", "export default defineConfig({ integrations });"],
		["no object literal", "export default defineConfig(config);"],
	])
		it(`leaves what it cannot patch: ${name}`, () => {
			const r = run(`${HEAD}${config}\n`);
			expect(r.ok).toBe(false);
			expect(r.out).toBe(`${HEAD}${config}\n`);
		});
});
