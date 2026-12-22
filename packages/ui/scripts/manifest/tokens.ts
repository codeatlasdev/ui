/** Design tokens (`--ca-*` custom properties) and surface styles (`[data-style]` blocks of materials.css). */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { TokenKind } from "../../src/cli/check/token-kinds.ts";
import { contrastFloors } from "../../src/lib/theme/contrast.ts";
import {
	defineTheme,
	designDefaults,
	designTokens,
	ROLE_TOKENS,
	STYLES,
	type SurfaceStyle,
} from "../../src/lib/theme/define.ts";
import { DESIGN_STYLES } from "../../src/lib/theme/styles.ts";
import { LIB } from "./paths.ts";
import { kindOf } from "./token-kind.ts";

// ── tokens ────────────────────────────────────────────────────────────────────

export interface ManifestToken {
	name: string;
	/** Value in `:root` (light / default). */
	value: string;
	/** Value under `.dark`, when it differs. */
	dark?: string;
	/** What the value is, so a tool knows which properties take it; none for a keyword or a ratio (#2230). */
	kind?: TokenKind;
	/** Where it is defined: `tokens.css`, `springs.css` (opt-in sheet), `presets/amber.css` or another stylesheet. */
	source: string;
	/**
	 * A consumer may set it (`defineTheme({ aliases })`, `overrides`, their own CSS) and the kit keeps it stable:
	 * declared in the core sheets or written by `defineTheme`. `false`: a per-material or per-component local
	 * the stylesheets compute, which a style switch rewrites.
	 */
	public: boolean;
	/** The pair a colour role must satisfy, e.g. "4.5:1 on --ca-surface-base". Public colour roles only. */
	contrast?: string;
	/** Nearest preceding section comment, e.g. "Spacing scale". */
	group?: string;
	/** Comment immediately above the declaration: what the token is for and its guarantees. */
	description?: string;
}

/** A token as the stylesheets declare it; `buildTokens` adds `public` and `contrast`. */
type RawToken = Omit<ManifestToken, "public" | "contrast" | "kind">;

/** `── Spacing scale (base 4 px) ──` section dividers inside CSS comments. */
const SECTION = /^\s*──\s*([^─(\n*]+?)\s*(?:\(|─|\*|$)/m;

/**
 * One CSS comment, never longer than its own `*\/`. A lazy `[\s\S]*?` can be made to run on to a LATER `*\/` when the
 * rest of the pattern fails, so a "comments before a rule" group swallowed every rule up to the next comment (#1537).
 */
const COMMENT = String.raw`\/\*(?:(?!\*\/)[\s\S])*\*\/`;
const RULE = new RegExp(String.raw`(?:${COMMENT}\s*)*([^{}/]+)\{((?:${COMMENT}|[^{}])*)\}`, "g");
const RULE_WITH_NOTES = new RegExp(String.raw`((?:${COMMENT}\s*)*)([^{}/]+)\{([^{}]*)\}`, "g");

/** Parse `--ca-*: value;` declarations per rule, keeping `:root` and `.dark` values apart. */
export function extractTokens(css: string, source: string, out: Map<string, RawToken>) {
	let group: string | undefined;
	// A body may hold comments with braces (`defineTheme({ typography })`), which are not rule delimiters.
	for (const rule of css.matchAll(RULE)) {
		const selector = rule[1].trim();
		// `.dark` rules (also `.dark[data-preset=..]`, `.dark [data-preset=..]`) fill the dark value.
		const isDark = /\.dark\b|data-theme-scope="dark"/.test(selector);
		// Walk the body so section comments between declarations update `group` in order.
		let note: string | undefined;
		let end = 0;
		for (const t of rule[2].matchAll(/\/\*([\s\S]*?)\*\/|(--ca-[\w-]+)\s*:\s*([^;]+);/g)) {
			// A comment documents the declaration DIRECTLY under it: a blank line in between cuts it off (#1710).
			if (/\n[ \t]*\n/.test(rule[2].slice(end, t.index))) note = undefined;
			// A comment that starts on the line of the declaration before it is that declaration's, not the next one's.
			const trailing = end > 0 && !rule[2].slice(end, t.index).includes("\n");
			end = t.index + t[0].length;
			if (t[1] !== undefined) {
				if (trailing) continue;
				const section = t[1].match(SECTION)?.[1];
				// A section divider ends the comment above it; a prose comment documents the declaration below it.
				if (section) {
					group = section;
					note = undefined;
				} else note = t[1].replace(/\s*\n\s*\*?\s*/g, " ").trim() || undefined;
				continue;
			}
			const description = note;
			note = undefined;
			const name = t[2];
			const value = t[3]
				.trim()
				.replace(/\s+/g, " ")
				.replace(/\s*\/\*[\s\S]*?\*\//g, "");
			const prev = out.get(name);
			if (!prev) {
				const t0: RawToken = isDark
					? { name, value: "", dark: value, source, group }
					: { name, value, source, group };
				if (description) t0.description = description;
				out.set(name, t0);
			} else {
				if (isDark) prev.dark ??= value;
				else if (prev.value === "") prev.value = value;
				if (description) prev.description ??= description;
			}
		}
	}
}

/** Stylesheets whose declarations are the kit's public surface; `presets/amber.css` is the canonical preset. */
const CORE_SHEETS = ["tokens.css", "springs.css", "presets/amber.css"];

/**
 * The public tokens: every `--ca-*` the core sheets declare, plus every one `defineTheme` can write (design knobs
 * at their widest, the colour roles, the type scale), wherever its stylesheet lives. Component tokens
 * (`--ca-btn-*`) are documented per component and left out.
 */
export function publicTokenNames(core: Iterable<string>): string[] {
	const wide = defineTheme({
		radius: 1,
		controlRadius: "lg",
		density: 0.9,
		border: { width: 2, strong: 3 },
		typography: {
			scale: 1.1,
			weights: { regular: 1, medium: 1, semibold: 1, bold: 1, heading: 1 },
			headingTracking: "0",
			headingCase: "none",
			displayTracking: "0",
			displayLeading: 1,
			displaySizes: { 1: "1px", 2: "1px", 3: "1px" },
			labelTracking: "0",
			labelCase: "none",
			lineHeight: 1.5,
			measure: "1ch",
		},
		type: Object.fromEntries(
			["title", "heading", "body", "label", "caption", "num"].map((r) => [
				r,
				{ size: "1px", leading: 1, tracking: "0", weight: 400 },
			])
		),
		elevation: "hard",
		motion: { scale: 2, enter: "none", easing: "spring" },
		iconStroke: 2,
		noise: 0.1,
		paper: "grid",
	});
	return [
		...new Set([
			...core,
			...Object.values(ROLE_TOKENS),
			...Object.keys(designDefaults()),
			...Object.keys(designTokens(wide)),
		]),
	].sort();
}

/** Tokens no stylesheet divider names (the generated preset sheets, `defineTheme` roles, springs): their family. */
const FAMILY_GROUPS: readonly [RegExp, string][] = [
	[/^--ca-text-(?:title|heading|body|label|caption|num)-/, "Typography"],
	[/^--ca-semantic-/, "Semantic colours"],
	[/^--ca-spring-/, "Springs"],
	[/^--ca-(?:glass|glow|vibrancy|mat)-|^--ca-page-mesh$/, "Glass and surfaces"],
	[/^--ca-(?:brand|surface|text|outline|focus|scrim|tooltip)-/, "Colour roles"],
];

export function buildTokens(): ManifestToken[] {
	const out = new Map<string, RawToken>();
	const styles = join(LIB, "styles");
	// Core sheets first, so a name's value, group and source are the canonical ones. Built-ins repeat the same
	// names per preset; the amber file (`:root` default) stands for all of them. springs.css is the opt-in sheet:
	// listed so search_tokens finds the springs.
	const core = new Set<string>();
	for (const sheet of CORE_SHEETS) {
		extractTokens(readFileSync(join(styles, sheet), "utf8"), sheet, out);
		for (const name of out.keys()) core.add(name);
	}
	for (const sheet of readdirSync(styles)
		.filter((f) => f.endsWith(".css"))
		.sort())
		if (!CORE_SHEETS.includes(sheet))
			extractTokens(readFileSync(join(styles, sheet), "utf8"), sheet, out);
	const isPublic = new Set(publicTokenNames(core));
	// A role `defineTheme` writes but no stylesheet declares (the sheets read it with a fallback): public, no default.
	for (const name of isPublic)
		if (!out.has(name)) out.set(name, { name, value: "", source: "defineTheme" });
	const floors = contrastFloors();
	const roles = new Set<string>(Object.values(ROLE_TOKENS));
	const valueOf = (name: string) => out.get(name)?.value || out.get(name)?.dark;
	return [...out.values()]
		.map((t) => ({
			...t,
			// A role `defineTheme` writes with no default in a sheet is a colour.
			kind: roles.has(t.name) ? "color" : kindOf(t.value || t.dark || "", valueOf),
			group: t.group ?? FAMILY_GROUPS.find(([re]) => re.test(t.name))?.[1],
			public: isPublic.has(t.name),
			...(floors[t.name] ? { contrast: floors[t.name] } : {}),
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
}

/** The checked-in list `defineTheme({ aliases })` validates against (`src/lib/theme/public-tokens.ts`). */
export function publicTokensModule(tokens: readonly ManifestToken[]): string {
	const lines: string[] = [];
	let line = "";
	for (const t of tokens)
		if (t.public) {
			const name = t.name.replace(/^--ca-/, "");
			if (line && line.length + name.length + 1 > 96) {
				lines.push(line);
				line = "";
			}
			line += line ? ` ${name}` : name;
		}
	lines.push(line);
	return `// Generated by scripts/build-manifest.ts (bun run manifest): do not edit.
// The public \`--ca-*\` tokens (without the prefix): the keys \`defineTheme({ aliases })\` accepts. A test fails
// when a core stylesheet declares a token that is missing here (#677).
export const PUBLIC_TOKEN_LIST = \`
${lines.join("\n")}
\`;
`;
}

// ── surfaces ──────────────────────────────────────────────────────────────────

export interface ManifestSurface {
	/** Value of `<html data-style>` (and `colorScheme.setStyle`). */
	id: SurfaceStyle;
	/** The comment above the `[data-style="id"]` block in materials.css. */
	description?: string;
	/**
	 * What the style does to every `--ca-blur-*` token: `full` leaves the `:root` glass blur,
	 * `reduced` rewrites it to a lighter blur, `none` turns it off (opaque surfaces).
	 */
	blur: "full" | "reduced" | "none";
	/** Every custom property the `[data-style]` blocks of this id rewrite, in first-seen order. */
	tokens: string[];
	/** The package default (`defineTheme` without `defaultStyle`). */
	packageDefault: boolean;
	/** Design recipes (`designStyle(id)`) whose `defaultStyle` is this one. */
	recipes: string[];
}

/** `[data-style="x"]` selectors of a rule, with or without a `.dark`/`html` prefix. */
const STYLE_SELECTOR = /\[data-style="([a-z]+)"\]/g;
const BLUR_TOKEN = /^--ca-(?:blur-[a-z-]+|(?:overlay|panel|chrome|upload)-blur)$/;

/** Read the surface styles out of `[data-style]` rules: blur behaviour, rewritten tokens, description. */
export function extractSurfaces(
	css: string
): Pick<ManifestSurface, "id" | "description" | "blur" | "tokens">[] {
	const acc = new Map<
		string,
		{ description?: string; own?: boolean; tokens: Map<string, string> }
	>();
	for (const rule of css.matchAll(RULE_WITH_NOTES)) {
		const ids = [...rule[2].matchAll(STYLE_SELECTOR)].map((m) => m[1]);
		if (!ids.length) continue;
		// The nearest comment above the block: `── Solid — opaque, no blur ── ` → "Solid — opaque, no blur".
		const note = [...rule[1].matchAll(/\/\*([\s\S]*?)\*\//g)].pop()?.[1];
		const description = note
			?.replace(/^[\s*─-]*|[\s*─-]*$/g, "")
			.replace(/\s*\n\s*\*?\s*/g, " ")
			.replace(/\s*─+.*$/, "")
			.trim();
		const decls = [...rule[3].matchAll(/(--ca-[\w-]+)\s*:\s*([^;]+);/g)];
		for (const id of ids) {
			const cur = acc.get(id) ?? { tokens: new Map<string, string>() };
			// A style's own block comment beats the comment of a grouped rule that lists it with others.
			if (description && (cur.description === undefined || (ids.length === 1 && !cur.own))) {
				cur.description = description;
				cur.own = ids.length === 1;
			}
			for (const d of decls) if (!cur.tokens.has(d[1])) cur.tokens.set(d[1], d[2].trim());
			acc.set(id, cur);
		}
	}
	return [...acc].map(([id, v]) => {
		const blurs = [...v.tokens].filter(([name]) => BLUR_TOKEN.test(name));
		const blur = !blurs.length
			? "full"
			: blurs.every(([, value]) => value === "none")
				? "none"
				: "reduced";
		return {
			id: id as SurfaceStyle,
			description: v.description,
			blur,
			tokens: [...v.tokens.keys()],
		};
	});
}

/** Styles with no `[data-style]` block: glass is the `:root` token set every other style rewrites (it is opt-in; the package default is solid). */
const GLASS_DESCRIPTION: Partial<Record<SurfaceStyle, string>> = {
	glass:
		"Glass (opt-in): the :root tokens untouched, full blur, translucent tints, glow and rim (the look of the liquid recipe)",
};

/**
 * Every surface style, from `materials.css`: the `[data-style]` blocks give the blur and the tokens,
 * `STYLES` gives the valid ids (glass is the `:root` set, it has no block), `DESIGN_STYLES` the recipes.
 */
export function buildSurfaces(): ManifestSurface[] {
	const found = new Map(
		extractSurfaces(readFileSync(join(LIB, "styles/materials.css"), "utf8")).map((s) => [s.id, s])
	);
	return STYLES.map((id) => {
		const f = found.get(id);
		const description = f?.description ?? GLASS_DESCRIPTION[id];
		return {
			id,
			...(description ? { description } : {}),
			blur: f?.blur ?? "full",
			tokens: f?.tokens ?? [],
			packageDefault: id === "solid",
			recipes: Object.values(DESIGN_STYLES)
				.filter((d) => (d.theme.defaultStyle ?? "solid") === id)
				.map((d) => d.id),
		};
	});
}
