import { afterAll, describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { exportDart, runTokensExport } from "../../src/cli/tokens-export.ts";
import { checkBrandParity } from "../../src/lib/brand-model.js";
import { defaultPresetTokens, defineTheme } from "../../src/lib/theme/define.js";
import { toHex } from "../../src/lib/utils/color.js";
import { evalColor } from "../../src/lib/utils/css-color-mix.js";
import { cleanTmp, tmpDir } from "../_helpers/tmp";
import { brand } from "../seo/brand-fixture";

// #1150: the theme and the brand as Dart for a Flutter app, from the same tokens the web reads.
afterAll(cleanTmp);

const theme = defineTheme({ presets: [{ id: "red", color: "#ed3237" }], defaultPreset: "red" });
const tokens = defaultPresetTokens(theme);
const dart = exportDart(theme, brand);

/** `name: Color(0xAARRGGBB)` pairs of the `light` or `dark` constant. */
function colors(scheme: "light" | "dark"): Record<string, string> {
	const block = dart.match(
		new RegExp(`static const CaColors ${scheme} = CaColors\\(([\\s\\S]*?)\\n  \\);`)
	);
	return Object.fromEntries(
		[...(block?.[1] ?? "").matchAll(/(\w+): Color\(0x([0-9A-F]{8})\)/g)].map((m) => [m[1], m[2]])
	);
}
const camel = (token: string) =>
	token.replace(/^--ca-/, "").replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
const rgb8 = (hex: string) => hex.slice(2).toLowerCase();

describe("tokens export --format dart: colours (#1150)", () => {
	it("the brand colour is the token to the last bit of 8-bit sRGB, in both schemes", () => {
		for (const scheme of ["light", "dark"] as const)
			for (const t of [
				"--ca-brand-main",
				"--ca-brand-fill",
				"--ca-surface-base",
				"--ca-text-primary",
			]) {
				const generated = colors(scheme)[camel(t)];
				expect(generated, `${scheme} ${t}`).toBeDefined();
				expect(`#${rgb8(generated)}`).toBe(toHex(tokens[scheme][t as `--ca-${string}`]) as string);
			}
	});

	it("exports the preset colours and the status and action colours of tokens.css", () => {
		for (const scheme of ["light", "dark"] as const) {
			const got = Object.keys(colors(scheme));
			for (const t of Object.keys(tokens[scheme]))
				if (evalColor(tokens[scheme][t as `--ca-${string}`]) !== null)
					expect(got).toContain(camel(t));
			for (const n of [
				"semanticSuccess",
				"semanticErrorFill",
				"semanticErrorContrast",
				"actionHover",
				"actionSelected",
			])
				expect(got, n).toContain(n);
			expect(got.length).toBeGreaterThan(50);
		}
		expect(Object.keys(colors("light")).sort()).toEqual(Object.keys(colors("dark")).sort());
	});

	it("the status colours are tokens.css's own, per scheme", () => {
		expect(colors("light").semanticSuccess).toBe(
			`FF${toHex("oklch(0.44 0.155 150)")?.slice(1).toUpperCase()}`
		);
		expect(colors("dark").semanticSuccess).toBe(
			`FF${toHex("oklch(0.86 0.165 150)")?.slice(1).toUpperCase()}`
		);
	});

	it("a translucent token keeps its alpha in the first byte", () => {
		const hover = colors("dark").actionHover;
		const alpha = evalColor("oklch(1 0 0 / 0.075)")?.alpha as number;
		expect(alpha).toBeLessThan(1);
		expect(Number.parseInt(hover.slice(0, 2), 16)).toBe(Math.round(alpha * 255));
		expect(colors("dark").brandMain.slice(0, 2)).toBe("FF");
	});

	it("is a ThemeExtension with copyWith and lerp, and a ThemeData per brightness", () => {
		expect(dart).toContain("class CaColors extends ThemeExtension<CaColors>");
		expect(dart).toContain("CaColors copyWith(");
		expect(dart).toContain("CaColors lerp(ThemeExtension<CaColors>? other, double t)");
		expect(dart).toContain("ThemeData caThemeData(Brightness brightness)");
		expect(dart).toContain("primary: c.brandFill");
		expect(dart).toContain("extensions: <ThemeExtension<dynamic>>[c]");
		expect(dart).toMatch(/^\/\/ GENERATED/);
	});

	it("is the same bytes every time", () => {
		expect(exportDart(theme, brand)).toBe(dart);
	});
});

describe("tokens export --format dart: brand (#1150)", () => {
	const glyphs = [...dart.matchAll(/CaBrandGlyph\((d: [^)]*)\)/g)].map((m) => m[1]);

	it("the mark's paths come out equal to defineBrand's, in order", () => {
		expect(dart).toContain(`static const String viewBox = '${brand.mark.viewBox}';`);
		const svg = `<svg>${glyphs
			.map((g) => {
				const d = g.match(/d: '([^']*)'/)?.[1];
				const rule = g.includes("evenOdd: true") ? ' fill-rule="evenodd"' : "";
				return `<path d="${d}"${rule}/>`;
			})
			.join("")}</svg>`;
		expect(checkBrandParity(brand, svg)).toEqual([]);
	});

	it("carries role, order and tone of each glyph", () => {
		expect(glyphs).toHaveLength(brand.mark.glyphs.length);
		for (const [i, g] of brand.mark.glyphs.entries()) {
			expect(glyphs[i]).toContain(`role: CaBrandRole.${g.role}`);
			expect(glyphs[i]).toContain(`order: ${g.order}`);
			expect(glyphs[i]).toContain(`tone: CaBrandTone.${g.tone}`);
		}
	});

	it("the mark colours and the canvas are the brand's own, per scheme", () => {
		expect(dart).toContain("static const Color inkLight = Color(0xFF111111);");
		expect(dart).toContain("static const Color sparkDark = Color(0xFFFB923C);");
		expect(dart).toContain("static const Color canvasLight = Color(0xFFF4EDE2);");
		expect(dart).toContain("static const Color canvasDark = Color(0xFF100E0C);");
	});

	it("without a brand there is no CaBrand", () => {
		expect(exportDart(theme)).not.toContain("CaBrand");
	});

	it("a name with a quote or a dollar is escaped, not executed", () => {
		const odd = { ...brand, name: "Joe's $HOME" };
		expect(exportDart(theme, odd)).toContain("static const String name = 'Joe\\'s \\$HOME';");
	});
});

describe("codeatlas-ui tokens export (#1150)", () => {
	const project = () => {
		const root = tmpDir("tokens-export");
		mkdirSync(join(root, "src/lib"), { recursive: true });
		writeFileSync(
			join(root, "src/lib/theme.js"),
			`export const theme = { presets: [{ id: "red", color: "#ed3237" }], defaultPreset: "red" };`
		);
		return root;
	};
	const run = async (root: string, o: Parameters<typeof runTokensExport>[1] = {}) => {
		const lines: string[] = [];
		const code = await runTokensExport(root, {
			format: "dart",
			theme: "src/lib/theme.js",
			out: "lib/ca_theme.dart",
			log: (m) => lines.push(m),
			...o,
		});
		return { code, out: lines.join("\n") };
	};

	it("writes the file for the app's theme", async () => {
		const root = project();
		const { code } = await run(root);
		expect(code).toBe(0);
		const text = readFileSync(join(root, "lib/ca_theme.dart"), "utf8");
		const app = defaultPresetTokens(
			defineTheme({ presets: [{ id: "red", color: "#ed3237" }], defaultPreset: "red" })
		);
		expect(text).toContain(
			`brandMain: Color(0xFF${toHex(app.dark["--ca-brand-main"])?.slice(1).toUpperCase()})`
		);
	});

	it("reads the brand from a module exporting `brand`", async () => {
		const root = project();
		writeFileSync(
			join(root, "brand.js"),
			`export const brand = { name: "Acme", mark: { viewBox: "0 0 10 10", glyphs: [{ d: "M0 0h10v10H0z", role: "letter", order: 0 }] }, canvas: { light: "#ffffff", dark: "#000000" } };`
		);
		const { code } = await run(root, { brand: "brand.js" });
		expect(code).toBe(0);
		expect(readFileSync(join(root, "lib/ca_theme.dart"), "utf8")).toContain("d: 'M0 0h10v10H0z'");
	});

	it("--check passes on a fresh file and names the drift once it was edited by hand", async () => {
		const root = project();
		await run(root);
		expect((await run(root, { check: true })).code).toBe(0);
		const file = join(root, "lib/ca_theme.dart");
		writeFileSync(
			file,
			readFileSync(file, "utf8").replace(
				/brandMain: Color\(0xFF[0-9A-F]{6}\)/,
				"brandMain: Color(0xFFF2545B)"
			)
		);
		const { code, out } = await run(root, { check: true });
		expect(code).toBe(1);
		expect(out).toMatch(/lib\/ca_theme\.dart is out of date/);
		expect(readFileSync(file, "utf8")).toContain("0xFFF2545B");
	});

	it("--check on a missing file fails and writes nothing", async () => {
		const root = project();
		const { code } = await run(root, { check: true });
		expect(code).toBe(1);
		expect(existsSync(join(root, "lib/ca_theme.dart"))).toBe(false);
	});

	it("an unknown format, an unloadable theme and an unloadable brand exit 1 with the reason", async () => {
		const root = project();
		expect((await run(root, { format: "swift" })).out).toMatch(/format.*dart/);
		expect((await run(root, { theme: "nope.js" })).out).toMatch(/cannot load the theme/);
		expect((await run(root, { brand: "nope.js" })).out).toMatch(/cannot load the brand/);
		for (const o of [{ format: "swift" }, { theme: "nope.js" }, { brand: "nope.js" }])
			expect((await run(root, o)).code).toBe(1);
	});

	it("without --theme and without src/lib/theme.ts it exports the default theme", async () => {
		const root = tmpDir("tokens-export-default");
		const code = await runTokensExport(root, { format: "dart", out: "ca.dart", log: () => {} });
		expect(code).toBe(0);
		expect(readFileSync(join(root, "ca.dart"), "utf8")).toContain("class CaColors");
	});
});
