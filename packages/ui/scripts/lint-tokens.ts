// Guards the CSS rules that broke glass or layout in production before.
// Run: bun scripts/lint-tokens.ts   (exit 1 on any violation; wired into `validate`)
//
//   will-change      a file that blurs (backdrop-filter, data-ca-blur, .ca-surface) must not declare
//                    will-change: it promotes the layer and the blur captures transparent content.
//   viewport-unit    a literal 100vh/100dvh/100svh/100lvh must go through var(--ca-vh)
//                    (tokens.css defines the token; test harnesses are exempt).
//   backdrop-owner   `backdrop-filter` is declared in styles/surface.css and styles/materials.css only.
//                    A component sets `data-ca-blur="<role>"` (or uses .ca-surface), so `html[data-style]`
//                    drives every blur from one place and the order/will-change rules have one file to guard.
//   backdrop-order   -webkit-backdrop-filter must come BEFORE backdrop-filter in a rule:
//                    Lightning CSS keeps only the prefixed one otherwise.
//   input-font-size  a literal font-size under 16px on an input/textarea/select rule
//                    makes iOS Safari zoom on focus.
//   svelte-ignore    `svelte-ignore` takes warning codes only; any prose after them is read
//                    as more codes and the real warning comes back (fails a11y builds).
//   breakpoint       width media queries use the one scale (600/900/1200/1536, max = N-0.02);
//                    container queries are exempt (they size against a box, not the viewport).
//   text-disabled    `color: var(--ca-text-disabled)` belongs to disabled controls only; de-emphasised
//                    information uses --ca-text-hint (prose.css list markers are decorative and allowed).
//   focus-ring       a focus rule must read var(--ca-focus-ring), not a literal --ca-brand-main.
//   focus ratchet    (#1229) one focus system: a package rule that draws its own focus edge, or an
//                    `outline: none`, is debt counted per file; scripts/focus-ratchet.json holds the
//                    ceiling, which only goes down (`--update-focus` lowers it, never raises it).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { BREAKPOINTS } from "../src/lib/components/Layout/breakpoints.ts";

/** Every rule `lintSource` can report: each has an entry in the rules registry (`lint: "tokens/<rule>"`). */
export const TOKEN_RULES = [
	"will-change",
	"viewport-unit",
	"backdrop-order",
	"backdrop-owner",
	"input-font-size",
	"svelte-ignore",
	"breakpoint",
	"media-literal",
	"text-disabled",
	"focus-ring",
] as const;

/** The rules above plus the focus ratchet, which reports on its own (`[focus ratchet]`). */
export const TOKEN_CHECKS = [...TOKEN_RULES, "focus-ratchet"] as const;

export interface Violation {
	file: string;
	line: number;
	rule: (typeof TOKEN_RULES)[number];
	message: string;
}

const COMMENT = /\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g;
const lineOf = (s: string, i: number) => s.slice(0, i).split("\n").length;

/** The regions of a file that hold CSS: the whole file, or the <style> blocks of a .svelte file. */
function cssRegions(file: string, src: string): { text: string; offset: number }[] {
	if (file.endsWith(".css")) return [{ text: src, offset: 0 }];
	const out: { text: string; offset: number }[] = [];
	for (const m of src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g))
		out.push({ text: m[1] ?? "", offset: (m.index ?? 0) + m[0].indexOf(">") + 1 });
	return out;
}

/** The only files that may declare `backdrop-filter` (see the backdrop-owner rule). */
const BACKDROP_OWNERS = /(^|[\\/])styles[\\/](surface|materials)\.css$/;

const INPUT_SELECTOR =
	/(^|[\s,>+~(])(input|textarea|select)\b|\[contenteditable|-input\b|__input\b/;

/** Allowed width breakpoints (px) for min-width; max-width uses the same minus 0.02. The scale is owned by layout.ts. */
export const BREAKPOINT_WIDTHS: number[] = Object.values(BREAKPOINTS);

/** The message when a width is off the shared scale, else undefined. */
function offScale(
	kind: string,
	value: string,
	unit: string,
	text = `(${kind}-width: ${value}${unit})`
) {
	const px = Number(value) * (unit === "px" ? 1 : 16);
	const ok = BREAKPOINT_WIDTHS.some((b) => (kind === "min" ? px === b : px === b - 0.02));
	return ok
		? undefined
		: `${text}: use the breakpoint scale (min-width ${BREAKPOINT_WIDTHS.join("/")}px, max-width N-0.02px) or a container query`;
}

/** Pure: lint one file's source. Test harnesses skip the viewport-unit and breakpoint rules. */
export function lintSource(file: string, source: string): Violation[] {
	const v: Violation[] = [];
	for (const m of source.matchAll(/(?:<!--|\/\/)\s*svelte-ignore\s+([^\n]*?)(?:-->|$)/gm)) {
		const codes = (m[1] ?? "").trim();
		// Each repetition must consume a separator, so a code can be split only one way (linear time).
		if (!/^[a-z0-9_]+(?:(?:\s*,\s*|\s+)[a-z0-9_]+)*$/.test(codes))
			v.push({
				file,
				line: lineOf(source, m.index ?? 0),
				rule: "svelte-ignore",
				message: `svelte-ignore must list only warning codes, got "${codes}": put the reason in its own comment`,
			});
	}
	// Blank comments but keep newlines so reported line numbers stay right.
	const src = source.replace(COMMENT, (m) => m.replace(/[^\n]/g, " "));
	const isHarness = /\.test\.|\/tests?\//.test(file);
	const regions = cssRegions(file, src);
	const css = regions.map((r) => r.text).join("\n");

	// A file that blurs (declares the filter, or opts into a role / .ca-surface) must not promote its layer.
	if (/(^|[^-\w])backdrop-filter\s*:/m.test(css) || /data-ca-blur|ca-surface/.test(src)) {
		for (const r of regions)
			for (const m of r.text.matchAll(/(^|[^-\w])will-change\s*:/g))
				v.push({
					file,
					line: lineOf(src, r.offset + (m.index ?? 0) + m[1].length),
					rule: "will-change",
					message:
						"will-change in a file that uses backdrop-filter: it promotes the layer and kills the blur",
				});
	}

	if (!BACKDROP_OWNERS.test(file))
		for (const r of regions)
			for (const m of r.text.matchAll(/(^|[^-\w])(?:-webkit-)?backdrop-filter\s*:/g))
				v.push({
					file,
					line: lineOf(src, r.offset + (m.index ?? 0) + m[1].length),
					rule: "backdrop-owner",
					message:
						'backdrop-filter belongs to styles/surface.css: set data-ca-blur="<role>" on the element (tiers: ultra-thin, thin, regular, thick, chrome, mat-thin, mat-regular, overlay, chrome-layer, tooltip, sheet) or use .ca-surface',
				});

	// A width in a `matchMedia("(max-width: …)")` string is the same viewport scale as one in a stylesheet. A script
	// that can import reads it from the scale (`mediaUp` / `mediaBelow`); an Astro inline script, which ships as
	// written, keeps a literal on the scale.
	if (!isHarness && /\.(ts|js|astro|svelte)$/.test(file))
		for (const m of src.matchAll(
			/matchMedia\(\s*["'`][^"'`]*?\((min|max)-width:\s*([\d.]+)(px|rem|em)\)/g
		)) {
			const line = lineOf(src, m.index ?? 0);
			const bad = offScale(m[1], m[2], m[3]);
			if (bad) v.push({ file, line, rule: "breakpoint", message: bad });
			else if (!file.endsWith(".astro"))
				v.push({
					file,
					line,
					rule: "media-literal",
					message: `matchMedia with a typed width: use mediaUp("md") / mediaBelow("md") from @codeatlasdev/ui (Layout/breakpoints.ts in the package)`,
				});
		}

	for (const r of regions) {
		if (!isHarness && !/styles[\\/]tokens\.css$/.test(file))
			for (const m of r.text.matchAll(/(?<![\w.-])100(?:vh|dvh|svh|lvh)\b/g))
				v.push({
					file,
					line: lineOf(src, r.offset + (m.index ?? 0)),
					rule: "viewport-unit",
					message: `literal ${m[0]}: use var(--ca-vh) (dynamic viewport with a 100vh fallback)`,
				});
		if (!isHarness)
			// Only `@media` preludes: `@container` measures a box (its width is content-derived), not the viewport scale.
			for (const m of r.text.matchAll(
				/(?<=@media[^{;]*)\((min|max)-width:\s*([\d.]+)(px|rem|em)\)/g
			)) {
				const bad = offScale(m[1], m[2], m[3], m[0]);
				if (bad)
					v.push({
						file,
						line: lineOf(src, r.offset + (m.index ?? 0)),
						rule: "breakpoint",
						message: bad,
					});
			}

		for (const rule of r.text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
			const body = rule[2] ?? "";
			const bodyAt = r.offset + (rule.index ?? 0) + (rule[1]?.length ?? 0) + 1;
			const std = /(^|[^-\w])backdrop-filter\s*:/.exec(body);
			const pre = /-webkit-backdrop-filter\s*:/.exec(body);
			if (std && pre && std.index + std[1].length < pre.index)
				v.push({
					file,
					line: lineOf(src, bodyAt + std.index + std[1].length),
					rule: "backdrop-order",
					message:
						"backdrop-filter is declared before -webkit-backdrop-filter: Lightning CSS drops the standard one",
				});

			const sel = rule[1] ?? "";
			const disabledSel =
				/:disabled|\[disabled|\[aria-disabled|\[data-disabled|--disabled|__disabled|:global\([^)]*disabled/.test(
					sel
				);
			const td = /(^|[^-\w])color\s*:\s*var\(--ca-text-disabled\)/.exec(body);
			if (td && !disabledSel && !/prose\.css$/.test(file))
				v.push({
					file,
					line: lineOf(src, bodyAt + td.index + td[1].length),
					rule: "text-disabled",
					message:
						"--ca-text-disabled is for disabled controls only: use --ca-text-hint for de-emphasised information",
				});
			if (/:focus(-visible|-within)?\b/.test(sel)) {
				const fr = /--ca-brand-main/.exec(body);
				if (fr && /outline[\w-]*\s*:[^;]*--ca-brand-main/.test(body))
					v.push({
						file,
						line: lineOf(src, bodyAt + fr.index),
						rule: "focus-ring",
						message:
							"focus rule reads --ca-brand-main: use var(--ca-focus-ring) so the ring token themes it",
					});
			}

			if (INPUT_SELECTOR.test(rule[1] ?? "")) {
				const fs = /(^|[^-\w])font-size\s*:\s*([\d.]+)px/.exec(body);
				if (fs && Number(fs[2]) < 16 && !/max\(/.test(body.slice(fs.index, fs.index + 40)))
					v.push({
						file,
						line: lineOf(src, bodyAt + fs.index + fs[1].length),
						rule: "input-font-size",
						message: `font-size ${fs[2]}px on an input rule: iOS zooms on focus below 16px (use max(16px, ...) under coarse pointers)`,
					});
			}
		}
	}
	return v;
}

/** Focus debt of one file: rules with a `:focus*` selector that draw an edge, and `outline: none`. */
export interface FocusDebt {
	focus: number;
	outlineNone: number;
}

/** A ceiling is the debt plus the reason the file genuinely needs its own rule (#1464). */
export interface FocusCeiling extends FocusDebt {
	why: string;
}

export function focusDebt(file: string, source: string): FocusDebt {
	const d: FocusDebt = { focus: 0, outlineNone: 0 };
	for (const r of cssRegions(file, source.replace(COMMENT, "")))
		for (const rule of r.text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
			const body = rule[2] ?? "";
			if (
				/:focus(-visible|-within)?\b/.test(rule[1] ?? "") &&
				/(^|[;\s])(outline(-[\w-]+)?|box-shadow|border(-[\w-]+)?-color)\s*:/.test(body)
			)
				d.focus++;
			d.outlineNone += [...body.matchAll(/(^|[;\s])outline\s*:\s*(none|0)\b/g)].length;
		}
	return d;
}

const LOWER = "lower scripts/focus-ratchet.json (bun scripts/lint-tokens.ts --update-focus)";

/** Messages for every file above its ceiling (or new), and for every ceiling left above the count. */
export function checkFocusRatchet(
	now: Record<string, FocusDebt>,
	ceiling: Record<string, FocusCeiling>
): string[] {
	const out: string[] = [];
	for (const [file, d] of Object.entries(now)) {
		const max = ceiling[file] ?? { focus: 0, outlineNone: 0, why: "" };
		if (d.focus > max.focus)
			out.push(
				`${file}: ${d.focus} focus rules drawing their own edge, ceiling ${max.focus} (one focus system, #1229)`
			);
		if (d.outlineNone > max.outlineNone)
			out.push(
				`${file}: ${d.outlineNone} outline: none, ceiling ${max.outlineNone} (one focus system, #1229)`
			);
	}
	for (const [file, max] of Object.entries(ceiling)) {
		const d = now[file] ?? { focus: 0, outlineNone: 0 };
		if (d.focus < max.focus)
			out.push(`${file}: ${d.focus} focus rules, ceiling ${max.focus}: ${LOWER}`);
		if (d.outlineNone < max.outlineNone)
			out.push(`${file}: ${d.outlineNone} outline: none, ceiling ${max.outlineNone}: ${LOWER}`);
		if (!max.why?.trim())
			out.push(`${file}: a file that keeps its own focus rule says why in \`why\` (#1464)`);
	}
	return out;
}

function* walk(dir: string): Generator<string> {
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, e.name);
		if (e.isDirectory()) {
			if (e.name !== "node_modules" && e.name !== "__screenshots__") yield* walk(p);
		} else if (/\.(css|svelte|astro|ts|js)$/.test(e.name)) yield p;
	}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const here = dirname(fileURLToPath(import.meta.url));
	// The package and the docs site share the contract.
	const lib = join(here, "../src/lib");
	const roots = [lib, join(here, "../../../site/src")];
	const all: Violation[] = [];
	for (const root of roots)
		for (const f of walk(root))
			all.push(...lintSource(relative(join(here, "../../.."), f), readFileSync(f, "utf8")));
	for (const x of all) console.error(`${x.file}:${x.line}  [${x.rule}] ${x.message}`);

	// Focus ratchet: package files only; base.css is the one focus system.
	const ratchetFile = join(here, "focus-ratchet.json");
	const now: Record<string, FocusDebt> = {};
	for (const f of walk(lib)) {
		const rel = relative(lib, f).split("\\").join("/");
		if (!/\.(svelte|css)$/.test(rel) || rel.includes(".test.") || rel === "styles/base.css")
			continue;
		const d = focusDebt(rel, readFileSync(f, "utf8"));
		if (d.focus || d.outlineNone) now[rel] = d;
	}
	const ceiling: Record<string, FocusCeiling> = JSON.parse(readFileSync(ratchetFile, "utf8"));
	if (process.argv.includes("--update-focus")) {
		const lowered: Record<string, FocusCeiling> = {};
		for (const [file, max] of Object.entries(ceiling)) {
			const d = now[file];
			if (!d) continue;
			lowered[file] = {
				focus: Math.min(max.focus, d.focus),
				outlineNone: Math.min(max.outlineNone, d.outlineNone),
				why: max.why,
			};
		}
		writeFileSync(ratchetFile, `${JSON.stringify(lowered, null, "\t")}\n`);
		console.log("focus ratchet: lowered to the current counts (never raised)");
	}
	const ratchet = checkFocusRatchet(now, JSON.parse(readFileSync(ratchetFile, "utf8")));
	for (const m of ratchet) console.error(`[focus ratchet] ${m}`);

	if (all.length || ratchet.length) {
		console.error(`\n${all.length + ratchet.length} token lint violation(s)`);
		process.exit(1);
	}
	console.log("lint-tokens: ok");
}
