/**
 * `codeatlas-ui tokens export --format dart` (#1150): the theme and the brand as Dart for a Flutter
 * app that stays in Flutter. The colours are the ones the web reads (`defaultPresetTokens`, resolved
 * to 8-bit sRGB by the same parser as `toHex`), so a primary that drifts from the brand cannot be
 * typed by hand any more; `--check` fails when the generated file is out of date.
 *
 * Output: `CaColors` (a `ThemeExtension` with `light` and `dark`), `caThemeData(Brightness)` and, with a
 * brand, `CaBrand` with the mark's path data, as `defineBrand` has it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { type BrandDefinition, type BrandInput, defineBrand } from "../lib/brand-model.js";
import { defaultPresetTokens, defineTheme, type ResolvedTheme } from "../lib/theme/define.js";
import { evalColor } from "../lib/utils/css-color-mix.js";
import { relPosix } from "./paths.js";

/** Roles `caThemeData` reads: a theme without one of them cannot make a `ColorScheme`. */
const REQUIRED = [
	"brandFill",
	"brandContrast",
	"semanticErrorFill",
	"semanticErrorContrast",
	"surfaceBase",
	"surfaceRaised",
	"textPrimary",
	"outlineDefault",
	"focusRing",
];

const camel = (token: string) =>
	token.replace(/^--ca-/, "").replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

const byte = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, "0");

/** `Color(0xAARRGGBB)` of a parsed colour; the alpha byte is `FF` for an opaque one. */
function dartColor(c: NonNullable<ReturnType<typeof evalColor>>): string {
	return `Color(0x${hex2(byte(c.alpha))}${c.rgb.map((v) => hex2(byte(v))).join("")})`;
}

const dartString = (s: string) => `'${s.replace(/[\\'$]/g, "\\$&").replace(/\n/g, "\\n")}'`;

/** `--ca-*: value` pairs of every rule of a stylesheet whose selector satisfies `pick`. */
function declarations(css: string, pick: (selector: string) => boolean): Record<string, string> {
	const out: Record<string, string> = {};
	for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g))
		if (pick(rule[1]))
			for (const d of rule[2].matchAll(/(--ca-[\w-]+)\s*:\s*([^;]+);/g)) out[d[1]] = d[2].trim();
	return out;
}

/**
 * The colours `tokens.css` declares outside the presets (status tones, action states, glass): the
 * source of truth for them is the stylesheet, so it is read, not copied. `dist/styles/` next to the
 * bundled bin, `src/lib/styles/` when run from source.
 */
function staticColors(): { light: Record<string, string>; dark: Record<string, string> } {
	const here = dirname(fileURLToPath(import.meta.url));
	const file = [`${here}/../styles/tokens.css`, `${here}/../lib/styles/tokens.css`].find(
		existsSync
	);
	if (!file) throw new Error("tokens.css not found next to the CLI");
	const css = readFileSync(file, "utf8");
	const isDark = (sel: string) => /\.dark\b|data-theme-scope="dark"/.test(sel);
	return {
		light: declarations(css, (sel) => sel.trim() === ":root" || sel.includes(":root,")),
		dark: declarations(css, isDark),
	};
}

/** Light and dark colour maps as the browser resolves them: the static sheet, then the preset over it. */
function schemeColors(theme: ResolvedTheme): Record<"light" | "dark", Record<string, string>> {
	const preset = defaultPresetTokens(theme);
	const base = staticColors();
	const light = { ...base.light, ...preset.light, ...theme.overrides.light };
	// Layer order: the static sheet, then presets (a light-only preset token still applies in dark), each scheme's own last.
	const dark = {
		...base.light,
		...base.dark,
		...preset.light,
		...preset.dark,
		...theme.overrides.light,
		...theme.overrides.dark,
	};
	return { light, dark };
}

/** name -> `Color(...)` for the tokens in `only`, sorted by name. */
function colorTable(map: Record<string, string>, only: Set<string>): [string, string][] {
	return Object.entries(map)
		.flatMap(([token, value]) => {
			const name = camel(token);
			const c = only.has(name) ? evalColor(value) : null;
			return c ? [[name, dartColor(c)] as [string, string]] : [];
		})
		.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/** The Dart source for `theme` (its default preset, light and dark) and, optionally, `brand`. */
export function exportDart(theme: ResolvedTheme, brand?: BrandDefinition): string {
	const tokens = schemeColors(theme);
	const names = (m: Record<string, string>) =>
		new Set(
			Object.entries(m)
				.filter(([, v]) => evalColor(v) !== null)
				.map(([k]) => camel(k))
		);
	const lightNames = names(tokens.light);
	const shared = new Set([...names(tokens.dark)].filter((n) => lightNames.has(n)));
	const light = colorTable(tokens.light, shared);
	const dark = colorTable(tokens.dark, shared);
	const fields = light.map(([n]) => n);
	const missing = REQUIRED.filter((r) => !fields.includes(r));
	if (missing.length)
		throw new Error(
			`the theme has no colour for ${missing.join(", ")}: cannot build a ColorScheme`
		);

	const list = (rows: string[], sep = "\n") => rows.join(sep);
	const out: string[] = [
		"// GENERATED by `codeatlas-ui tokens export --format dart`. Do not edit: change the theme and export again.",
		"// ignore_for_file: lines_longer_than_80_chars, deprecated_member_use",
		"import 'package:flutter/material.dart';",
		"",
		"/// Colour roles of the theme, light and dark: `Theme.of(context).extension<CaColors>()!`.",
		"@immutable",
		"class CaColors extends ThemeExtension<CaColors> {",
		"  const CaColors({",
		list(fields.map((f) => `    required this.${f},`)),
		"  });",
		"",
		list(fields.map((f) => `  final Color ${f};`)),
		"",
		"  static const CaColors light = CaColors(",
		list(light.map(([n, c]) => `    ${n}: ${c},`)),
		"  );",
		"",
		"  static const CaColors dark = CaColors(",
		list(dark.map(([n, c]) => `    ${n}: ${c},`)),
		"  );",
		"",
		"  @override",
		"  CaColors copyWith({",
		list(fields.map((f) => `    Color? ${f},`)),
		"  }) {",
		"    return CaColors(",
		list(fields.map((f) => `      ${f}: ${f} ?? this.${f},`)),
		"    );",
		"  }",
		"",
		"  @override",
		"  CaColors lerp(ThemeExtension<CaColors>? other, double t) {",
		"    if (other is! CaColors) return this;",
		"    return CaColors(",
		list(fields.map((f) => `      ${f}: Color.lerp(${f}, other.${f}, t)!,`)),
		"    );",
		"  }",
		"}",
		"",
		"/// A Material theme with the same colours the web reads, and [CaColors] as an extension.",
		"ThemeData caThemeData(Brightness brightness) {",
		"  final c = brightness == Brightness.dark ? CaColors.dark : CaColors.light;",
		"  return ThemeData(",
		"    useMaterial3: true,",
		"    brightness: brightness,",
		"    colorScheme: ColorScheme(",
		"      brightness: brightness,",
		"      primary: c.brandFill,",
		"      onPrimary: c.brandContrast,",
		"      secondary: c.brandFill,",
		"      onSecondary: c.brandContrast,",
		"      error: c.semanticErrorFill,",
		"      onError: c.semanticErrorContrast,",
		"      surface: c.surfaceRaised,",
		"      onSurface: c.textPrimary,",
		"    ),",
		"    scaffoldBackgroundColor: c.surfaceBase,",
		"    dividerColor: c.outlineDefault,",
		"    focusColor: c.focusRing,",
		"    extensions: <ThemeExtension<dynamic>>[c],",
		"  );",
		"}",
	];

	if (brand) {
		const rgb = (hex: string) => `Color(0xFF${hex.slice(1).toUpperCase()})`;
		const tone = (scheme: "light" | "dark", t: "ink" | "spark") => {
			const set = brand.colors[scheme][t];
			if (set) return rgb(set);
			const token = t === "ink" ? "--ca-text-primary" : "--ca-brand-main";
			const c = evalColor(tokens[scheme][token]);
			return c ? dartColor(c) : "Color(0xFF000000)";
		};
		out.push(
			"",
			"enum CaBrandRole { letter, bar }",
			"",
			"/// `ink` is the outline colour of the mark, `spark` its accent.",
			"enum CaBrandTone { ink, spark }",
			"",
			"/// One glyph of the mark: SVG path data in the coordinates of [CaBrand.viewBox].",
			"class CaBrandGlyph {",
			"  const CaBrandGlyph({",
			"    required this.d,",
			"    required this.role,",
			"    required this.order,",
			"    required this.tone,",
			"    required this.evenOdd,",
			"  });",
			"",
			"  final String d;",
			"  final CaBrandRole role;",
			"  final int order;",
			"  final CaBrandTone tone;",
			"  final bool evenOdd;",
			"}",
			"",
			"/// The brand as `defineBrand` has it.",
			"class CaBrand {",
			"  const CaBrand._();",
			"",
			`  static const String name = ${dartString(brand.name)};`,
			`  static const String viewBox = ${dartString(brand.mark.viewBox)};`,
			`  static const Color inkLight = ${tone("light", "ink")};`,
			`  static const Color inkDark = ${tone("dark", "ink")};`,
			`  static const Color sparkLight = ${tone("light", "spark")};`,
			`  static const Color sparkDark = ${tone("dark", "spark")};`,
			`  static const Color canvasLight = ${rgb(brand.canvas.light)};`,
			`  static const Color canvasDark = ${rgb(brand.canvas.dark)};`,
			"",
			"  static const List<CaBrandGlyph> glyphs = <CaBrandGlyph>[",
			...brand.mark.glyphs.map(
				(g) =>
					`    CaBrandGlyph(d: ${dartString(g.d)}, role: CaBrandRole.${g.role}, order: ${g.order}, tone: CaBrandTone.${g.tone}, evenOdd: ${g.fillRule === "evenodd"}),`
			),
			"  ];",
			"}"
		);
	}
	return `${out.join("\n")}\n`;
}

export interface TokensExportOptions {
	/** Only `dart`. */
	format?: string;
	/** Module exporting `theme` (or a default export): the `ThemeOptions` of the app. @default "src/lib/theme.ts", or the default theme when that file does not exist */
	theme?: string;
	/** Module exporting `brand` (a `defineBrand` result or its input). Without it the file has no `CaBrand`. */
	brand?: string;
	/** @default "lib/ca_theme.dart" */
	out?: string;
	/** Write nothing; exit 1 when `out` is missing or differs from what an export would write. */
	check?: boolean;
	log?: (msg: string) => void;
}

async function load(root: string, file: string): Promise<Record<string, unknown>> {
	const path = isAbsolute(file) ? file : resolve(root, file);
	return (await import(pathToFileURL(path).href)) as Record<string, unknown>;
}

export async function runTokensExport(root: string, o: TokensExportOptions = {}): Promise<0 | 1> {
	const log = o.log ?? console.log;
	const fail = (msg: string): 1 => {
		log(`tokens export: ${msg}`);
		return 1;
	};
	const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
	if (o.format !== "dart") return fail(`--format must be dart, got ${JSON.stringify(o.format)}.`);

	const themeFile = o.theme ?? "src/lib/theme.ts";
	let resolved: ResolvedTheme;
	try {
		const explicit = o.theme !== undefined;
		if (explicit || existsSync(resolve(root, themeFile))) {
			const mod = await load(root, themeFile);
			resolved = defineTheme((mod.theme ?? mod.default ?? {}) as Parameters<typeof defineTheme>[0]);
		} else resolved = defineTheme();
	} catch (e) {
		return fail(`cannot load the theme from ${resolve(root, themeFile)}: ${why(e)}`);
	}

	let brand: BrandDefinition | undefined;
	if (o.brand) {
		try {
			const mod = await load(root, o.brand);
			const given = (mod.brand ?? mod.default) as BrandInput | undefined;
			if (!given) throw new Error("it exports no `brand`");
			brand = defineBrand(given);
		} catch (e) {
			return fail(`cannot load the brand from ${resolve(root, o.brand)}: ${why(e)}`);
		}
	}

	let text: string;
	try {
		text = exportDart(resolved, brand);
	} catch (e) {
		return fail(why(e));
	}

	const out = resolve(root, o.out ?? "lib/ca_theme.dart");
	const shown = relPosix(root, out);
	if (o.check) {
		if (!existsSync(out)) return fail(`${shown} does not exist: run it without --check.`);
		if (readFileSync(out, "utf8") !== text)
			return fail(`${shown} is out of date: export again and commit the result.`);
		log(`tokens export: ${shown} is up to date.`);
		return 0;
	}
	mkdirSync(dirname(out), { recursive: true });
	writeFileSync(out, text);
	log(`tokens export: wrote ${shown}`);
	return 0;
}
