import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runThemeCheck } from "../../src/cli/theme-check.ts";
import { checkTokens, presetContrastIssues } from "../../src/lib/theme/contrast.ts";
import { defineTheme } from "../../src/lib/theme/define.ts";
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

	// #1799: a theme module that imports runes fails to load outside a bundler; the message names the module and the way out.
	it("names the module that failed and points to --tokens", async () => {
		const root = app(
			`import { store } from "./store.js";\nexport const theme = { presets: [] };\n`
		);
		writeFileSync(join(root, "src/lib/store.js"), "export const store = $state({});\n");
		const { code, out } = await run(root);
		expect(code).toBe(1);
		expect(out).toContain("$state is not defined");
		expect(out).toContain("store.js");
		expect(out).toContain("--tokens");
	});
});

// #1799: a token set an app derives at runtime (`colorScheme.setTokens`) is checked like a static theme.
describe("checkTokens and theme check --tokens (#1799)", () => {
	const PAIR = { brandFill: "#f27636", brandContrast: "#ffffff" };
	const PAYLOAD = { "--ca-brand-fill": PAIR.brandFill, "--ca-brand-contrast": PAIR.brandContrast };

	it("reports the same pairs and ratios as the static theme with the same colours", () => {
		const statik = presetContrastIssues(
			defineTheme({ presets: [{ id: "x", color: "#f27636", colors: { light: PAIR, dark: PAIR } }] })
		);
		const runtime = checkTokens(PAYLOAD);
		const shape = (is: { scheme: string; ratio: number }[]) =>
			is.map((i) => `${i.scheme} ${i.ratio.toFixed(2)}`).sort();
		expect(statik).toHaveLength(2);
		expect(shape(runtime)).toEqual(shape(statik));
		expect(runtime[0].message).toMatch(/brandContrast.*brandFill.*\d\.\d\d:1/);
	});

	it("measures text against a surface the payload darkens, and passes a sound set", () => {
		const issues = checkTokens({
			"--ca-surface-base": "#111111",
			"--ca-surface-raised": "#111111",
		});
		expect(issues.some((i) => i.scheme === "light" && i.role === "text")).toBe(true);
		const sound = {
			...PAYLOAD,
			"--ca-brand-contrast": "#1a0a00",
		};
		expect(checkTokens(sound)).toEqual([]);
	});

	it("theme check --tokens fails on the pair and passes a sound file", async () => {
		const root = app("export const theme = {};");
		writeFileSync(join(root, "bad.json"), JSON.stringify(PAYLOAD));
		writeFileSync(
			join(root, "ok.json"),
			JSON.stringify({ "--ca-brand-contrast": "#1a0a00", "--ca-brand-fill": "#f27636" })
		);
		const at = async (tokens: string) => {
			const lines: string[] = [];
			const code = await runThemeCheck(root, { tokens, log: (m) => lines.push(m) });
			return { code, out: lines.join("\n") };
		};
		const bad = await at("bad.json");
		expect(bad.code).toBe(1);
		expect(bad.out).toMatch(/bad\.json \(dark\).*brandContrast.*\d\.\d\d:1/);
		expect((await at("ok.json")).code).toBe(0);
		const broken = await at("missing.json");
		expect(broken.code).toBe(1);
		expect(broken.out).toContain("missing.json");
	});
});
