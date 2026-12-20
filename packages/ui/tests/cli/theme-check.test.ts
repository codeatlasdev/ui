import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runThemeCheck } from "../../src/cli/theme-check.ts";
import { cleanTmp, tmpDir } from "../_helpers/tmp";

// #829: `codeatlas-ui theme check` runs the build's contrast check on the app's theme without a Vite run, and
// fails (exit 1) on a pair under WCAG AA, so CI catches a hand-set colour before a build does.
afterAll(cleanTmp);
const app = (theme: string) => {
	const root = tmpDir("theme-check");
	mkdirSync(join(root, "src/lib"), { recursive: true });
	writeFileSync(join(root, "src/lib/theme.js"), theme);
	return root;
};
const run = async (root: string, file = "src/lib/theme.js") => {
	const lines: string[] = [];
	const code = await runThemeCheck(root, { theme: file, log: (m) => lines.push(m) });
	return { code, out: lines.join("\n") };
};

describe("codeatlas-ui theme check (#829)", () => {
	it("passes a theme whose colour roles hold AA", async () => {
		const { code, out } = await run(
			app(`export const theme = { presets: [{ id: "night", color: "#f27636" }] };`)
		);
		expect(code).toBe(0);
		expect(out).toMatch(/no contrast issue/i);
	});

	it("fails with the preset, scheme, pair and measured ratio of a hand-set pair under AA", async () => {
		const root = app(
			`export const theme = { presets: [{ id: "night", color: "#f27636", colors: { dark: { brandFill: "#f27636", brandContrast: "#ffffff" } } }] };`
		);
		const { code, out } = await run(root);
		expect(code).toBe(1);
		expect(out).toMatch(/night.*dark.*brandContrast.*brandFill.*\d\.\d\d:1/);
	});

	it("fails clearly when the theme cannot be loaded", async () => {
		const { code, out } = await run(app("export const theme = {};"), "src/lib/missing.js");
		expect(code).toBe(1);
		expect(out).toMatch(/cannot load the theme/);
	});
});
