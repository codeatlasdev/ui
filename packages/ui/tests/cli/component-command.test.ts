import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { componentCommand } from "../../src/cli/component-command.ts";
import { lookupComponent } from "../../src/cli/lookup.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

afterAll(cleanTmp);

const manifest = {
	components: [
		{
			name: "Button",
			import: "@codeatlasdev/ui",
			extends: "HTMLButtonAttributes",
			props: [{ name: "variant", type: "ButtonVariant | 'text'" }],
			snippets: [],
		},
	],
	exports: [
		{ name: "toast", import: "@codeatlasdev/ui", signature: "const toast: Toast" },
		{
			name: "ButtonVariant",
			import: "@codeatlasdev/ui",
			signature: "type ButtonVariant = 'filled' | 'outlined';",
		},
	],
};

/** A monorepo whose only install is under `apps/web`, as an isolated linker leaves it. */
function workspace() {
	const root = tmpDir("ca-component-");
	const dist = join(root, "apps/web/node_modules/@codeatlasdev/ui/dist");
	mkdirSync(dist, { recursive: true });
	writeFileSync(join(dist, "components.json"), JSON.stringify(manifest));
	return root;
}

function run(cwd: string, names: string[], list = false) {
	const out: string[] = [];
	const err: string[] = [];
	const code = componentCommand(
		{ names, list, json: true },
		{ cwd, own: "/nowhere", out: (t) => out.push(t), err: (t) => err.push(t) }
	);
	return { code, out: out.join("\n"), err: err.join("\n") };
}

describe("codeatlas-ui component (#2421)", () => {
	it("prints a component from the root and from a package, as get_component does", () => {
		const root = workspace();
		for (const cwd of [root, join(root, "apps/web")]) {
			const r = run(cwd, ["button"]);
			expect(r.code).toBe(0);
			expect(r.out).toBe(lookupComponent(manifest, "button").text);
			expect(JSON.parse(r.out)).toMatchObject({
				extends: "HTMLButtonAttributes",
				props: [{ values: ["filled", "outlined", "text"] }],
			});
		}
	});

	it("falls through to an export, and fails with the nearest name", () => {
		const root = workspace();
		expect(run(root, ["toast"]).out).toContain("const toast");
		const r = run(root, ["Buton"]);
		expect(r.code).toBe(1);
		expect(r.err).toContain("Did you mean: Button");
		expect(run(root, ["Input"]).err).toContain("Use `TextField`");
	});

	it("lists by words", () => {
		expect(run(workspace(), ["button"], true).out).toContain('"Button"');
	});
});
