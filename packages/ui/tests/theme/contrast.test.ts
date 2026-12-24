import { describe, expect, it } from "bun:test";
import { BUILTIN_PRESETS } from "../../src/lib/theme/builtins.js";
import {
	CONTRAST_PAIRS,
	type ContrastPair,
	SURFACES as ON_SURFACES,
	pairedTokens,
	SURFACE_TOKENS,
} from "../../src/lib/theme/contrast-pairs.js";
import { DECORATIVE_TOKENS } from "../../src/lib/theme/decorative-tokens.js";
import { presetCSS, ROLE_TOKENS } from "../../src/lib/theme/define.js";
import { hexToRgb, type Rgb, wcagRatio } from "../../src/lib/utils/color-space.js";
import { compositeOver, evalColor } from "../../src/lib/utils/css-color-mix.js";
import { oklchToHex } from "../../src/lib/utils/palette-generator.js";

// WCAG 2 contrast on gamut-clipped sRGB, same conversion the package uses for chrome.
// Colors are kept sRGB-encoded (0..1) so alpha blends the way browsers do it (in encoded space);
// luminance linearizes only when computing the ratio.
/** Every `selector { body }` rule of a stylesheet, read once. The selector run is matched with no lookahead,
 * so this is linear in the source: a pattern like `[^{}]*(?::disabled|…)[^{}]*\{` retries its alternation at
 * every position of a brace-free run and is quadratic in it (5 s under load over every component, #1498). */
const cssRules = (src: string) =>
	[...src.matchAll(/([^{}]*)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1], body: m[2] }));
const rgb = hexToRgb;
const ratio = wcagRatio;
/** Composite an `oklch(L C H / a)` over an opaque background (encoded sRGB, like a browser). */
const over = (color: string, bg: Rgb): Rgb => {
	const alpha = Number(color.match(/\/\s*([\d.]+)\)/)?.[1] ?? 1);
	const fg = rgb(oklchToHex(color));
	return fg.map((v, i) => v * alpha + bg[i] * (1 - alpha)) as Rgb;
};

/** Token map of the `prefers-contrast: more` block for one scheme (`light` = first rule, `dark` = second). */
function contrastTokens(css: string, scheme: "light" | "dark") {
	const media = css.slice(css.indexOf("@media (prefers-contrast: more)"));
	const rules = [...media.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]);
	const body = rules[scheme === "light" ? 0 : 1];
	return Object.fromEntries(
		[...body.matchAll(/(--ca-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]])
	);
}

const brand = { id: "acme", color: "#0f766e" as const };
const sources = [...BUILTIN_PRESETS, brand];
// Darkest light surface and lightest dark surface a text token can sit on (generator constants).
const surface = (scheme: "light" | "dark", hue: number) =>
	rgb(oklchToHex(scheme === "light" ? `oklch(0.930 0.003 ${hue})` : `oklch(0.235 0.002 ${hue})`));

describe("prefers-contrast: more tokens", () => {
	for (const src of sources) {
		for (const scheme of ["light", "dark"] as const) {
			it(`${src.id} ${scheme}: secondary/hint text >= 7:1, outlines >= 3:1`, () => {
				const css = presetCSS(src, "hue" in src ? "builtin" : "brand");
				const tokens = contrastTokens(css, scheme);
				const hue = Number(tokens["--ca-text-secondary"].match(/\s([\d.]+)\)$/)?.[1]);
				const bg = surface(scheme, hue);
				for (const name of ["--ca-text-secondary", "--ca-text-hint"]) {
					expect(ratio(over(tokens[name], bg), bg), name).toBeGreaterThanOrEqual(7);
				}
				for (const name of ["--ca-outline-subtle", "--ca-outline-default", "--ca-outline-strong"]) {
					expect(ratio(over(tokens[name], bg), bg), name).toBeGreaterThanOrEqual(3);
				}
				expect(ratio(over(tokens["--ca-outline-strong"], bg), bg)).toBeGreaterThanOrEqual(7);
				// The #19/#20 tokens follow the same lift: control edge >= 3:1, disabled label >= 3:1.
				for (const name of ["--ca-outline-control", "--ca-text-disabled"])
					expect(ratio(over(tokens[name], bg), bg), name).toBeGreaterThanOrEqual(3);
			});
		}
	}

	it("brand presets get the block too, scoped like the base tokens", () => {
		const css = presetCSS(brand, "brand");
		expect(css).toMatch(/@media \(prefers-contrast: more\) \{\n\[data-preset="acme"\]/);
	});
});

// ── Role guarantees (#19-#24) ────────────────────────────────────────────────
// Every token a control or overlay is drawn with must hold its contrast on every surface it can sit
// on, in every preset and scheme (plus a brand preset). Resolved from the real CSS, no mirrored constants.
import { readdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { componentCss } from "../../scripts/manifest/styling.ts";
import { defineTheme, themeCSS } from "../../src/lib/theme/define.js";

const LIB = new URL("../../src/lib/", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, LIB), "utf8");
/** A component's CSS wherever it lives: its `<style>` and the sheets it imports. */
const cssOf = (p: string) => {
	const url = new URL(`components/${p}`, LIB);
	return componentCss(readFileSync(url, "utf8"), dirname(fileURLToPath(url)));
};
const tokensCss = read("styles/tokens.css");
const materialsCss = read("styles/materials.css");

/** `--ca-*: value;` declarations of the first rule whose selector list matches. */
function declsOf(source: string, selector: RegExp): Record<string, string> {
	const out: Record<string, string> = {};
	const css = source.replace(/\/\*[\s\S]*?\*\//g, "");
	for (const rule of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
		// A rule applies when ANY selector of its list matches.
		const sels = rule[1].split(",").map((x) => x.trim());
		if (!sels.some((x) => selector.test(x))) continue;
		for (const d of rule[2].matchAll(/(--ca-[\w-]+):\s*([^;]+);/g)) out[d[1]] ??= d[2].trim();
	}
	return out;
}

/** Resolved token map for one preset + scheme: static tokens, then preset tokens (both from the shipped CSS). */
function resolved(src: Parameters<typeof presetCSS>[0], scheme: "light" | "dark") {
	const kind = "hue" in src ? "builtin" : "brand";
	const css = presetCSS(src, kind).split("@media (prefers-contrast: more)")[0];
	const preset = declsOf(
		css,
		scheme === "light" ? /^\[data-preset=/ : /^\.dark\[data-preset=|^\.dark \[data-preset=/
	);
	const statics = declsOf(tokensCss, scheme === "light" ? /^:root/ : /^\.dark/);
	// Mode-invariant :root tokens (focus ring, overlay layer) apply to both schemes.
	const shared = { ...declsOf(tokensCss, /^:root$/), ...declsOf(materialsCss, /^:root$/) };
	return { ...shared, ...statics, ...preset };
}

/** Resolve `var(--x)` chains and `color-mix(in oklab, A p%, transparent)` to an `oklch(... / a)` string. */
function resolve(tokens: Record<string, string>, name: string): string {
	const v = expr(tokens, tokens[name]);
	if (!v) throw new Error(`token ${name} missing`);
	return v;
}
/** `var(--a)` and `var(--a, fallback)`, as the browser reads them: the fallback when `--a` is unset (#688). */
function expr(tokens: Record<string, string>, v: string | undefined): string | undefined {
	for (let i = 0; i < 8 && v?.startsWith("var("); i++) {
		const m = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(v);
		if (!m) break;
		v = tokens[m[1]] ?? m[2];
	}
	return v;
}

const SURFACES = [
	"--ca-surface-sunken",
	"--ca-surface-base",
	"--ca-surface-raised",
	"--ca-surface-overlay",
];
const surfaceRgb = (t: Record<string, string>, name: string) => rgb(oklchToHex(resolve(t, name)));
/** The 5% text tint a field is filled with, over a surface. */
const tint = (t: Record<string, string>, base: Rgb) =>
	over(`oklch(${/oklch\(([^)/]+)/.exec(resolve(t, "--ca-text-primary"))![1]} / 0.05)`, base);

describe("--ca-text-disabled (#21)", () => {
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: >= 3:1 on every surface`, () => {
				const t = resolved(src, scheme);
				for (const s of SURFACES) {
					const bg = surfaceRgb(t, s);
					expect(ratio(over(resolve(t, "--ca-text-disabled"), bg), bg), s).toBeGreaterThanOrEqual(
						3
					);
				}
			});
});

describe("--ca-outline-control (#20)", () => {
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: >= 3:1 on every surface and on the 5% field tint`, () => {
				const t = resolved(src, scheme);
				for (const s of SURFACES) {
					const bg = surfaceRgb(t, s);
					for (const fill of [bg, tint(t, bg)])
						expect(
							ratio(over(resolve(t, "--ca-outline-control"), fill), fill),
							s
						).toBeGreaterThanOrEqual(3);
				}
			});
});

describe("field variants (#763)", () => {
	const variant = (v: string) =>
		materialsCss.match(new RegExp(`\\[data-ca-field="${v}"\\]\\s*\\{([^}]*)\\}`))?.[1] ?? "";

	it("underline draws its edge with --ca-edge-boundary (the --ca-outline-control the pairs below hold at >= 3:1)", () => {
		expect(variant("underline")).toMatch(/--ca-field-shadow:[^;]*var\(--ca-edge-boundary\)/);
	});

	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: the filled fill keeps text >= 4.5:1 and the field edge-less fill is a 6% text tint`, () => {
				const t = resolved(src, scheme);
				for (const s of SURFACES) {
					const bg = surfaceRgb(t, s);
					const text = rgb(oklchToHex(resolve(t, "--ca-text-primary")));
					const fill = over(
						`oklch(${/oklch\(([^)/]+)/.exec(resolve(t, "--ca-text-primary"))![1]} / 0.06)`,
						bg
					);
					expect(ratio(text, fill), s).toBeGreaterThanOrEqual(4.5);
				}
			});
});

describe("--ca-semantic-error-contrast (#22)", () => {
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: >= 4.5:1 on --ca-semantic-error-fill`, () => {
				const t = resolved(src, scheme);
				const fill = surfaceRgb(t, "--ca-semantic-error-fill");
				const fg = rgb(oklchToHex(resolve(t, "--ca-semantic-error-contrast")));
				expect(ratio(fg, fill)).toBeGreaterThanOrEqual(4.5);
			});

	it("a theme that owns a light error colour derives a readable contrast", () => {
		const css = themeCSS(
			defineTheme({
				presets: [
					{ id: "pale", color: "#0f766e", colors: { light: { error: "oklch(0.80 0.12 22)" } } },
				],
			})
		);
		expect(css).toMatch(/--ca-semantic-error-contrast:\s*oklch\(0\.1/);
	});

	it("Button destructive reads the token, not a literal", () => {
		const btn = readFileSync(new URL("components/Button/Button.svelte", LIB), "utf8");
		const rule = btn.match(/\.ca-btn--destructive\s*\{[^}]*\}/)![0];
		expect(rule).toContain("var(--ca-semantic-error-contrast)");
	});
});

// #749: every solid semantic fill has a label of its own, in every preset and scheme (the way
// error does), so Badge and counters stop drawing white on the light dark-scheme tones.
describe("solid semantic fill/contrast pairs (#749)", () => {
	const TONES = ["success", "warning", "info", "error"] as const;
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			for (const tone of TONES)
				it(`${src.id} ${scheme}: ${tone} label >= 4.5:1 on its fill`, () => {
					const t = resolved(src, scheme);
					// The fill is the tone itself unless a theme sets `-fill` (Badge: `var(-fill, var(tone))`).
					const fill = surfaceRgb(
						t,
						t[`--ca-semantic-${tone}-fill`] ? `--ca-semantic-${tone}-fill` : `--ca-semantic-${tone}`
					);
					const fg = rgb(oklchToHex(resolve(t, `--ca-semantic-${tone}-contrast`)));
					expect(ratio(fg, fill)).toBeGreaterThanOrEqual(4.5);
				});

	// #1128: the two other Badge tones, `brand` (the accent) and `neutral`, keep the same contract: the
	// solid pill's label reads >= 4.5:1 on its fill, in every preset and scheme.
	const PAIRS = {
		brand: ["--ca-brand-fill", "--ca-brand-contrast"],
		neutral: ["--ca-text-secondary", "--ca-surface-base"],
	} as const;
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			for (const [tone, [fill, on]] of Object.entries(PAIRS))
				it(`${src.id} ${scheme}: ${tone} label >= 4.5:1 on its fill`, () => {
					const t = resolved(src, scheme);
					const fg = rgb(oklchToHex(resolve(t, on)));
					expect(ratio(fg, surfaceRgb(t, fill))).toBeGreaterThanOrEqual(4.5);
				});

	it("--ca-on-semantic stays, as the error contrast", () => {
		expect(tokensCss).toMatch(/--ca-on-semantic:\s*var\(--ca-semantic-error-contrast\)/);
	});

	it("a theme that owns a light success colour derives its fill and a readable contrast", () => {
		const css = themeCSS(
			defineTheme({
				presets: [
					{ id: "pale", color: "#0f766e", colors: { light: { success: "oklch(0.85 0.15 150)" } } },
				],
			})
		);
		expect(css).toMatch(/--ca-semantic-success-fill:\s*oklch\(0\.85 0\.15 150\)/);
		expect(css).toMatch(/--ca-semantic-success-contrast:\s*oklch\(0\.1/);
	});

	it("solid Badge reads the pairs, not the fixed on-semantic white", () => {
		const badge = cssOf("Badge/Badge.svelte");
		for (const tone of ["success", "warning", "info", "error"])
			expect(badge).toContain(`var(--ca-semantic-${tone}-contrast`);
		expect(badge).not.toMatch(/color:\s*var\(--ca-on-semantic\)/);
		expect(badge).not.toMatch(/--ca-badge-on:\s*var\(--ca-on-semantic\)/);
	});
});

// #675: a theme with a verified muted/on-muted pair per status gets it on subtle Badge, Alert, Chip
// and StatusChip (Callout is an Alert) with no selector override; unset keeps the derivation.
describe("status muted / fg pairs (#675)", () => {
	const pair = (tone: string) => ({
		muted: `--ca-semantic-${tone}-muted`,
		fg: `--ca-semantic-${tone}-fg`,
	});
	const sample = {
		light: {
			successMuted: "oklch(0.94 0.05 150)",
			successFg: "oklch(0.35 0.1 150)",
			warningMuted: "oklch(0.95 0.06 88)",
			warningFg: "oklch(0.38 0.08 88)",
			infoMuted: "oklch(0.94 0.04 235)",
			infoFg: "oklch(0.36 0.1 235)",
			errorMuted: "oklch(0.94 0.04 22)",
			errorFg: "oklch(0.4 0.15 22)",
			neutralMuted: "oklch(0.94 0.005 255)",
			neutralFg: "oklch(0.35 0.01 255)",
		},
		dark: {
			successMuted: "oklch(0.3 0.06 150)",
			successFg: "oklch(0.9 0.12 150)",
			warningMuted: "oklch(0.32 0.07 88)",
			warningFg: "oklch(0.92 0.13 88)",
			infoMuted: "oklch(0.3 0.06 235)",
			infoFg: "oklch(0.9 0.1 235)",
			errorMuted: "oklch(0.3 0.08 22)",
			errorFg: "oklch(0.92 0.09 22)",
			neutralMuted: "oklch(0.3 0.01 255)",
			neutralFg: "oklch(0.9 0.01 255)",
		},
	};
	const t = (scheme: "light" | "dark") =>
		resolved({ id: "ported", color: "#0f766e", colors: sample } as never, scheme);

	for (const scheme of ["light", "dark"] as const)
		for (const tone of ["success", "warning", "info", "error", "neutral"])
			it(`${scheme}: the ${tone} sample pair is emitted and holds >= 4.5:1`, () => {
				const tokens = t(scheme);
				const { muted, fg } = pair(tone);
				const bg = rgb(oklchToHex(resolve(tokens, muted)));
				expect(ratio(rgb(oklchToHex(resolve(tokens, fg))), bg)).toBeGreaterThanOrEqual(4.5);
			});

	it("Badge subtle, Alert, Chip and StatusChip read the pair before their derivation", () => {
		const read = cssOf;
		const files = [
			"Badge/Badge.svelte",
			"Alert/Alert.svelte",
			"Chip/Chip.svelte",
			"StatusChip/StatusChip.svelte",
		];
		for (const file of files) {
			const src = read(file);
			for (const tone of ["success", "warning", "info", "error"]) {
				const { muted, fg } = pair(tone);
				expect(src, `${file} ${muted}`).toContain(`var(${muted},`);
				expect(src, `${file} ${fg}`).toContain(`var(${fg},`);
			}
		}
		expect(read("Badge/Badge.svelte")).toContain("var(--ca-semantic-neutral-muted,");
		expect(read("Badge/Badge.svelte")).toContain("var(--ca-semantic-neutral-fg,");
	});
});

describe("overlay surfaces (#23)", () => {
	const overlayBg = declsOf(materialsCss, /^:root$/)["--ca-overlay-bg"];
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: text on --ca-overlay-bg >= 4.5:1 over white, black and gray`, () => {
				const t = resolved(src, scheme);
				const bgColor = resolve(t, "--ca-overlay-bg");
				const layer = /color-mix\(in oklab, (var\(.+\)) (\d+)%, transparent\)/.exec(bgColor);
				const colour = layer
					? `${expr(t, layer[1])?.replace(/\)$/, "")} / ${Number(layer[2]) / 100})`
					: bgColor;
				for (const backdrop of [
					[1, 1, 1],
					[0, 0, 0],
					[0.5, 0.5, 0.5],
				] as Rgb[]) {
					const surface = over(colour, backdrop);
					for (const text of ["--ca-text-primary", "--ca-text-secondary"])
						expect(
							ratio(rgb(oklchToHex(resolve(t, text))), surface),
							`${text} over ${backdrop[0]}`
						).toBeGreaterThanOrEqual(4.5);
				}
			});

	it("the default overlay is near-opaque and the thin glass stays available", () => {
		expect(overlayBg).toMatch(/94%|9[2-9]%|surface-overlay/);
		expect(declsOf(materialsCss, /^:root$/)["--ca-overlay-bg-glass"]).toBeTruthy();
	});
});

describe("--ca-focus-ring (#24)", () => {
	const NEIGHBOURS = ["--ca-action-hover", "--ca-action-selected"];
	const fills = (t: Record<string, string>) => {
		const out: [string, Rgb, Rgb][] = [];
		for (const s of SURFACES) {
			const bg = surfaceRgb(t, s);
			out.push([s, bg, bg]);
			for (const n of NEIGHBOURS) out.push([`${n} on ${s}`, over(resolve(t, n), bg), bg]);
		}
		return out;
	};
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: >= 3:1 on surfaces and on the hover/selected fills`, () => {
				const t = resolved(src, scheme);
				const ring = rgb(oklchToHex(resolve(t, "--ca-focus-ring")));
				for (const [name, fill] of fills(t))
					expect(ratio(ring, fill), name).toBeGreaterThanOrEqual(3);
			});

	// #1670: a list or menu item under the keyboard is a fill in the ring colour; its label must read on it.
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: --ca-focus-ring-contrast >= 4.5:1 on the ring fill`, () => {
				const t = resolved(src, scheme);
				const ring = rgb(oklchToHex(resolve(t, "--ca-focus-ring")));
				const fg = rgb(oklchToHex(resolve(t, "--ca-focus-ring-contrast")));
				expect(ratio(fg, ring)).toBeGreaterThanOrEqual(4.5);
			});

	it("a ring floats off filled controls: the offset gap shows the surface, not the fill", () => {
		// The brand fill is mid-tone, so no brand-hued ring is 3:1 from it AND from the page; WCAG 2.4.11
		// compares the ring with its adjacent pixels, which the 2px offset makes the surface.
		const t = resolved(sources[0], "light");
		expect(Number.parseFloat(resolve(t, "--ca-focus-ring-offset"))).toBeGreaterThanOrEqual(2);
		// The one focus system (#1229): buttons take the base ring, which carries the offset.
		const base = readFileSync(new URL("styles/base.css", LIB), "utf8");
		expect(
			base.match(/\n:focus-visible,\s*\n\[data-ca-ring\]:has\(:focus-visible\)\s*\{[^}]*\}/)![0]
		).toContain("--ca-focus-ring-offset");
		const btn = readFileSync(new URL("components/Button/Button.svelte", LIB), "utf8");
		expect(btn).not.toMatch(/\.ca-btn:focus-visible\s*\{[^}]*outline-offset/);
	});

	it("no component hard-codes --ca-brand-main inside a focus rule", () => {
		const offenders: string[] = [];
		const walk = (dir: URL) => {
			for (const e of readdirSync(dir, { withFileTypes: true })) {
				const u = new URL(e.name + (e.isDirectory() ? "/" : ""), dir);
				if (e.isDirectory()) walk(u);
				else if (/\.(svelte|css)$/.test(e.name) && !/\.test\./.test(e.name)) {
					const src = readFileSync(u, "utf8");
					for (const { selector, body } of cssRules(src))
						if (
							/:(?:focus-visible|focus-within|focus)\b/.test(selector) &&
							/--ca-brand-main/.test(body) &&
							!/focus-ring/.test(body)
						)
							offenders.push(`${e.name}: ${selector.trim().split("\n").pop()}`);
				}
			}
		};
		walk(new URL("components/", LIB));
		walk(new URL("styles/", LIB));
		expect(offenders).toEqual([]);
	});
});

describe("disabled controls keep their label legible (#19)", () => {
	it("no component dims a labelled element with opacity in a disabled rule", () => {
		const offenders: string[] = [];
		const walk = (dir: URL) => {
			for (const e of readdirSync(dir, { withFileTypes: true })) {
				const u = new URL(e.name + (e.isDirectory() ? "/" : ""), dir);
				if (e.isDirectory()) walk(u);
				else if (/\.(svelte|css)$/.test(e.name) && !/\.test\./.test(e.name)) {
					const src = readFileSync(u, "utf8");
					for (const { selector, body } of cssRules(src))
						if (
							/:disabled|\[aria-disabled|\[disabled|\[data-disabled|--disabled/.test(selector) &&
							/(^|[;\s])opacity:\s*0?\.\d/.test(body) &&
							!/loading/.test(selector)
						)
							offenders.push(`${e.name}: ${selector.trim().split("\n").pop()}`);
				}
			}
		};
		walk(new URL("components/", LIB));
		expect(offenders).toEqual([]);
	});

	it("filled/glass/destructive have an explicit disabled look from tokens", () => {
		const btn = readFileSync(new URL("components/Button/Button.svelte", LIB), "utf8");
		for (const v of ["filled", "glass", "destructive", "outlined"])
			expect(btn, v).toMatch(new RegExp(`\\.ca-btn--${v}:disabled`));
		expect(btn).toContain("var(--ca-action-disabled-bg)");
		expect(btn).toContain("var(--ca-text-disabled)");
	});

	// Label colour over the real fill, no opacity multiplication, for every preset and scheme.
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: disabled label >= 3:1 over disabled fill on every surface`, () => {
				const t = resolved(src, scheme);
				for (const s of SURFACES) {
					const bg = surfaceRgb(t, s);
					const fill = over(resolve(t, "--ca-action-disabled-bg"), bg);
					expect(
						ratio(over(resolve(t, "--ca-text-disabled"), fill), fill),
						s
					).toBeGreaterThanOrEqual(3);
				}
			});
});

describe("--ca-state-indicator: selected markers (#24)", () => {
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: >= 3:1 on surfaces and on hover/selected fills`, () => {
				const t = resolved(src, scheme);
				const mark = rgb(oklchToHex(resolve(t, "--ca-state-indicator")));
				for (const s of SURFACES) {
					const bg = surfaceRgb(t, s);
					expect(ratio(mark, bg), s).toBeGreaterThanOrEqual(3);
					for (const n of ["--ca-action-hover", "--ca-action-selected"])
						expect(ratio(mark, over(resolve(t, n), bg)), `${n} on ${s}`).toBeGreaterThanOrEqual(3);
				}
			});

	it("every control that is on draws its marker with the token", () => {
		for (const [file, sel] of [
			["Switch/switch.css", /\.ca-switch\[data-state='checked'\]\s*\{[^}]*\}/],
			["Slider/slider.css", /^\s*\.ca-slider__range\s*\{[^}]*\}/m],
			// One colour for every control that is on: in dark the action fill is another orange (#2414).
			["choice-mark.css", /\.ca-x-choice\[data-state='indeterminate'\]\s*\{[^}]*\}/],
			["ToggleGroup/SegmentedControl.svelte", /\.ca-seg__thumb\)\s*\{[^}]*\}/],
		] as const) {
			const src = readFileSync(new URL(`components/${file}`, LIB), "utf8");
			expect(src.match(sel)?.[0], file).toContain("--ca-state-indicator");
		}
	});
});

// The boundary of a choice control (#2414, WCAG 1.4.11): the token is measured above on every surface; these
// controls have to be drawn with it, and keep a line in forced colors, where fills and shadows are gone.
describe("an unchecked box and an off switch are found by their edge", () => {
	const css = (file: string) => readFileSync(new URL(`components/${file}`, LIB), "utf8");
	for (const [file, rest] of [
		["choice-mark.css", /\n {2}\.ca-x-choice \{[^}]*\}/],
		["Switch/switch.css", /\n {4}\.ca-switch \{[^}]*\}/],
		["Kanban/kanban.css", /\n {2}\.ca-kanban__check \{[^}]*\}/],
	] as const)
		it(`${file}: a line in --ca-edge-boundary at rest`, () => {
			const rule = css(file).match(rest)?.[0] ?? "";
			expect(rule).toMatch(/border(-color)?: [^;]*--ca-edge-boundary/);
		});

	it("forced colors draws the box, the track and what says they are on", () => {
		for (const file of ["choice-mark.css", "Switch/switch.css"]) {
			const forced = css(file).split("@media (forced-colors: active)")[1] ?? "";
			expect(forced, file).toContain("CanvasText");
			expect(forced, file).toContain("Highlight");
		}
	});

	it("forced colors marks the selected segment and toggle", () => {
		for (const file of ["ToggleGroup/segmented-layout.css", "ToggleGroup/toggle-group.css"]) {
			const forced = css(file).split("@media (forced-colors: active)")[1] ?? "";
			expect(forced, file).toMatch(/\[data-state='on'\][^}]*background: Highlight/);
		}
	});
});

// FilterGroup draws its caption on a `--ca-action-hover` pill that sits on any surface. The caption
// is readable content, and `--ca-text-hint` is the role for placeholders and disabled-adjacent hints
// that an app may set low (a custom preset gave it 4.1:1 on the raised surface and failed axe), so the
// caption must use the role that holds AA in every preset: `--ca-text-secondary`.
describe("FilterGroup label on its pill", () => {
	const css = readFileSync(new URL("components/FilterGroup/FilterGroup.svelte", LIB), "utf8");
	const token = css.match(/\.ca-filter-group__label\s*\{[^}]*?color:\s*var\((--ca-[\w-]+)\)/)?.[1];

	it("is drawn with a text role that is not the hint role", () => {
		expect(token).toBe("--ca-text-secondary");
	});

	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: its role is >= 4.5:1 on the pill over every surface`, () => {
				const t = resolved(src, scheme);
				const fill = resolve(t, "--ca-action-hover");
				for (const s of SURFACES) {
					const pill = over(fill, surfaceRgb(t, s));
					expect(ratio(over(resolve(t, token as string), pill), pill), s).toBeGreaterThanOrEqual(
						4.5
					);
				}
			});
});

// Button/IconButton `tone="neutral"` (#357): a secondary action drawn without brand colour. Label and
// border hold their contrast on the raised and overlay surfaces, and on the hover/pressed fills.
describe("Button tone=neutral (#357)", () => {
	const RAISED = ["--ca-surface-raised", "--ca-surface-overlay"];
	const btn = readFileSync(new URL("components/Button/Button.svelte", LIB), "utf8");
	const iconBtn = cssOf("Button/IconButton.svelte");

	it("draws the label and border from neutral tokens, never the brand ones", () => {
		for (const src of [btn, iconBtn]) {
			const rules = cssRules(src)
				.filter((r) => r.selector.includes("--neutral"))
				.map((r) => r.body)
				.join("\n");
			expect(rules).toContain("--ca-text-primary");
			expect(rules).toContain("--ca-outline-control");
			expect(rules).toContain("--ca-action-hover");
			expect(rules).not.toContain("--ca-brand");
		}
	});

	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: label >= 4.5:1, border >= 3:1 on raised/overlay and hover/pressed`, () => {
				const t = resolved(src, scheme);
				for (const s of RAISED) {
					const bg = surfaceRgb(t, s);
					const border = resolve(t, "--ca-outline-control");
					expect(ratio(over(border, bg), bg), `border on ${s}`).toBeGreaterThanOrEqual(3);
					for (const fillToken of [null, "--ca-action-hover", "--ca-action-selected"]) {
						const fill = fillToken ? over(resolve(t, fillToken), bg) : bg;
						for (const text of ["--ca-text-primary", "--ca-text-secondary"])
							expect(
								ratio(rgb(oklchToHex(resolve(t, text))), fill),
								`${text} on ${fillToken ?? "surface"} over ${s}`
							).toBeGreaterThanOrEqual(4.5);
					}
				}
			});
});

describe("Button tone=danger (#700)", () => {
	const RAISED = ["--ca-surface-base", "--ca-surface-raised", "--ca-surface-overlay"];
	const btn = readFileSync(new URL("components/Button/Button.svelte", LIB), "utf8");
	const iconBtn = cssOf("Button/IconButton.svelte");

	it("draws the label, border and tints from the error semantic, never the brand", () => {
		for (const src of [btn, iconBtn]) {
			const rules = cssRules(src)
				.filter((r) => r.selector.includes("--danger"))
				.map((r) => r.body)
				.join("\n");
			expect(rules).toContain("--ca-semantic-error");
			expect(rules).not.toContain("--ca-brand");
		}
	});

	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: error label >= 4.5:1 on the surfaces and its 6%/10% tints`, () => {
				const t = resolved(src, scheme);
				const label = resolve(t, "--ca-semantic-error");
				const [l, c, h] = /oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(label)!.slice(1);
				for (const s of RAISED) {
					const bg = surfaceRgb(t, s);
					for (const pct of [0, 6, 10]) {
						const fill = pct ? over(`oklch(${l} ${c} ${h} / ${pct / 100})`, bg) : bg;
						expect(
							ratio(rgb(oklchToHex(label)), fill),
							`label on ${pct}% tint over ${s}`
						).toBeGreaterThanOrEqual(4.5);
					}
				}
			});
});

// ── --ca-brand-text (#410) ───────────────────────────────────────────────────
// Brand-coloured text (outlined/ghost labels, links, active nav) must hold AA on every surface and
// on the hover/selected fills it sits on, for every built-in preset and for any brand a theme
// generates from a hex, light brands (lime, yellow, light cyan) included.
describe("--ca-brand-text (#410)", () => {
	const lightBrands = [
		{ id: "lime", color: "#B8F238" as const },
		{ id: "yellow", color: "#FFE14D" as const },
		{ id: "lightcyan", color: "#7DEBF5" as const },
		{ id: "white", color: "#FFFFFF" as const },
		{ id: "black", color: "#000000" as const },
		{ id: "pink", color: "#FF8FB8" as const },
	];
	const NEIGHBOURS = ["--ca-action-hover", "--ca-action-selected"];
	const cases = [...sources, ...lightBrands];
	for (const src of cases)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: >= 4.5:1 on surfaces and hover/selected fills`, () => {
				const t = resolved(src, scheme);
				const text = rgb(oklchToHex(resolve(t, "--ca-brand-text")));
				for (const s of SURFACES) {
					const bg = surfaceRgb(t, s);
					expect(ratio(text, bg), s).toBeGreaterThanOrEqual(4.5);
					for (const n of NEIGHBOURS)
						expect(ratio(text, over(resolve(t, n), bg)), `${n} on ${s}`).toBeGreaterThanOrEqual(
							4.5
						);
				}
			});

	it("a scheme brand set from a hex (colors.<scheme>.brand) is solved the same way", () => {
		const src = {
			id: "scoped",
			color: "#0f766e" as const,
			colors: { light: { brand: "#B8F238" as const } },
		};
		const t = resolved(src, "light");
		const text = rgb(oklchToHex(resolve(t, "--ca-brand-text")));
		for (const s of SURFACES) expect(ratio(text, surfaceRgb(t, s)), s).toBeGreaterThanOrEqual(4.5);
	});

	it("keeps the brand hue and stays close to a readable brand shade (not grey)", () => {
		const t = resolved({ id: "lime", color: "#B8F238" as const }, "light");
		expect(resolve(t, "--ca-brand-text")).toMatch(/^oklch\(\S+ 0\.[1-9]\S* 12\d/);
	});
});

// #706: hand-set solid error roles reach the dark scheme intact (the portal-inherited rule), and the
// generated label for a lone fill holds 4.5:1.
describe("preset errorFill / errorContrast (#706)", () => {
	const css = themeCSS(
		defineTheme({
			presets: [
				{
					id: "ported",
					color: "#0f766e",
					colors: { dark: { error: "oklch(0.72 0.16 25)", errorFill: "oklch(0.5 0.19 25)" } },
				},
			],
		})
	);
	it("keeps the light error text colour and the dark solid fill apart", () => {
		expect(css).toMatch(/--ca-semantic-error:\s*oklch\(0\.72 0\.16 25\)/);
		expect(css).toMatch(/--ca-semantic-error-fill:\s*oklch\(0\.5 0\.19 25\)/);
	});
	it("derives a label >= 4.5:1 on the hand-set fill", () => {
		const label = css.match(/--ca-semantic-error-contrast:\s*(oklch\([^)]*\))/)?.[1] ?? "";
		expect(
			ratio(rgb(oklchToHex(label)), rgb(oklchToHex("oklch(0.5 0.19 25)")))
		).toBeGreaterThanOrEqual(4.5);
	});
});

// #695: a hand-set control edge reaches the dark scheme and holds the 3:1 non-text floor on every surface.
describe("preset borderControl (#695)", () => {
	const edge = "oklch(0.55 0.015 255)";
	const css = themeCSS(
		defineTheme({
			presets: [{ id: "ported", color: "#0f766e", colors: { dark: { borderControl: edge } } }],
		})
	);
	it("emits --ca-outline-control from the role", () => {
		expect(css).toMatch(new RegExp(`--ca-outline-control:\\s*${edge.replace(/[().]/g, "\\$&")}`));
	});
	it("the sample edge holds 3:1 on every dark surface", () => {
		const t = resolved(
			{ id: "ported", color: "#0f766e", colors: { dark: { borderControl: edge } } } as never,
			"dark"
		);
		for (const s of [
			"--ca-surface-sunken",
			"--ca-surface-base",
			"--ca-surface-raised",
			"--ca-surface-overlay",
		])
			expect(ratio(rgb(oklchToHex(edge)), surfaceRgb(t, s)), s).toBeGreaterThanOrEqual(3);
	});
});

describe("chart placeholder stroke (#1079)", () => {
	// An empty chart with no words beside its line (a sparkline) is a graphic the user must make out (WCAG 1.4.11): the
	// line, read from ChartEmpty.svelte so the test follows the component, is >= 3:1 on every surface. With words, the
	// words say it and the line is decoration.
	const canvas = read("charts/ChartEmpty.svelte");
	const m =
		/\[data-alone\] \{ border-color:\s*color-mix\(in oklab, var\((--[\w-]+)\) (\d+)%, transparent\)/.exec(
			canvas
		);
	it("the stroke is a text token mixed with transparency", () => {
		expect(m?.[1]).toBe("--ca-text-secondary");
	});
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: >= 3:1 on every surface`, () => {
				const t = resolved(src, scheme);
				const parts = /oklch\(([^)/]+)/.exec(resolve(t, m![1]))![1];
				for (const s of SURFACES) {
					const bg = surfaceRgb(t, s);
					const stroke = over(`oklch(${parts} / ${Number(m![2]) / 100})`, bg);
					expect(ratio(stroke, bg), s).toBeGreaterThanOrEqual(3);
				}
			});
});

// ── The pair registry (#829) ─────────────────────────────────────────────────
// Every row of CONTRAST_PAIRS (src/lib/theme/contrast-pairs.ts) is measured here, in every built-in preset and a
// brand preset, light and dark, from the shipped CSS. A public colour token that is in no row, and not listed as
// decorative with a reason, fails the last test: a new token cannot be forgotten.
describe("contrast pair registry (#829)", () => {
	/** `var(--x)` replaced by the token's value (its own `var()` fallback when unset), until none is left. */
	const subst = (tokens: Record<string, string>, expression: string): string => {
		let v = expression;
		for (let i = 0; i < 8 && v.includes("var("); i++)
			v = v.replace(/var\((--[\w-]+)(?:,\s*((?:[^()]|\([^()]*\))+))?\)/g, (_, name, fb) => {
				const t = tokens[name] ?? fb;
				if (t === undefined) throw new Error(`token ${name} missing`);
				return t;
			});
		return v;
	};
	const color = (tokens: Record<string, string>, name: string, fallback?: string) => {
		const raw = tokens[name]?.trim() ? tokens[name] : fallback;
		if (!raw) return null;
		const c = evalColor(subst(tokens, raw));
		if (!c) throw new Error(`${name}: cannot evaluate ${raw}`);
		return c;
	};
	/** Worst ratio of `fg` on `on` over every surface (translucent sides composited over it), or null when the theme sets neither side. */
	const worst = (tokens: Record<string, string>, pair: ContrastPair) => {
		const surfaces = SURFACE_TOKENS.map((s) =>
			color(tokens, s, s === SURFACE_TOKENS[4] ? tokens["--ca-surface-overlay"] : undefined)
		)
			.filter((c): c is NonNullable<typeof c> => c !== null)
			.map((c) => blend(c, [1, 1, 1]));
		const fg = color(tokens, pair.fg, pair.fgOr);
		if (!fg) throw new Error(`${pair.fg} is not declared`);
		let min = Number.POSITIVE_INFINITY;
		const onColor = pair.on === ON_SURFACES ? null : color(tokens, pair.on, pair.onOr);
		if (pair.on !== ON_SURFACES && !onColor) throw new Error(`${pair.on} is not declared`);
		for (const s of surfaces) {
			const bg = onColor ? blend(onColor, s) : s;
			min = Math.min(min, ratio(blend(fg, bg), bg));
		}
		return min;
	};
	const blend = (c: { rgb: Rgb; alpha: number }, bg: Rgb): Rgb =>
		c.rgb.map((v, i) => v * c.alpha + bg[i] * (1 - c.alpha)) as Rgb;

	for (const src of sources)
		for (const scheme of ["light", "dark"] as const) {
			const base = resolved(src, scheme);
			const css = presetCSS(src, "hue" in src ? "builtin" : "brand");
			const more = { ...base, ...contrastTokens(css, scheme) };
			for (const pair of CONTRAST_PAIRS) {
				const label = `${pair.fg} on ${pair.on === ON_SURFACES ? "every surface" : pair.on}`;
				if (pair.min !== undefined)
					it(`${src.id} ${scheme}: ${label} >= ${pair.min}:1`, () => {
						expect(worst(base, pair)).toBeGreaterThanOrEqual(pair.min as number);
					});
				if (pair.more !== undefined)
					it(`${src.id} ${scheme}: ${label} >= ${pair.more}:1 under prefers-contrast: more`, () => {
						expect(worst(more, pair)).toBeGreaterThanOrEqual(pair.more as number);
					});
			}
		}

	it("every public colour token is in a pair or listed as decorative", async () => {
		const { buildTokens } = await import("../../scripts/manifest/tokens.ts");
		const roles = new Set<string>(Object.values(ROLE_TOKENS));
		const paired = pairedTokens();
		const colours = buildTokens().filter(
			(t) =>
				t.public &&
				(roles.has(t.name) ||
					evalColor(t.value) !== null ||
					evalColor(t.dark ?? "") !== null ||
					/^color-mix\(/.test(t.value))
		);
		const loose = colours
			.map((t) => t.name)
			// The categorical palette is measured pair by pair in cat-palette.test.ts.
			.filter((n) => !paired.has(n) && !(n in DECORATIVE_TOKENS) && !/^--ca-cat\b/.test(n));
		expect(loose, "add a CONTRAST_PAIRS row, or DECORATIVE_TOKENS with the reason").toEqual([]);
		const stale = Object.keys(DECORATIVE_TOKENS).filter(
			(n) => paired.has(n) || !colours.some((t) => t.name === n)
		);
		expect(stale, "listed as decorative but paired, or no longer a public colour token").toEqual(
			[]
		);
	});

	it("accessibility.mdx lists the registry rows (bun packages/ui/scripts/contrast-table.ts rewrites it)", async () => {
		const { ACCESSIBILITY_MDX, withContrastPairs } =
			await import("../../scripts/contrast-table.ts");
		const mdx = readFileSync(ACCESSIBILITY_MDX, "utf8");
		expect(mdx).toBe(withContrastPairs(mdx));
	});
});

// Text and Heading `tone` (#2483): the colour each tone paints (components/Text/typography.css) on the page and a card.
describe("Text tones (#2483)", () => {
	const mix = (t: Record<string, string>, hue: string) =>
		`color-mix(in oklab, ${resolve(t, hue)} 65%, ${resolve(t, "--ca-text-primary")})`;
	for (const src of sources)
		for (const scheme of ["light", "dark"] as const)
			it(`${src.id} ${scheme}: every tone >= 4.5:1 on base and raised`, () => {
				const t = resolved(src, scheme);
				const tones = {
					default: resolve(t, "--ca-text-primary"),
					muted: resolve(t, "--ca-text-secondary"),
					hint: resolve(t, "--ca-text-hint"),
					brand: resolve(t, "--ca-brand-text"),
					success: mix(t, "--ca-semantic-success"),
					warning: mix(t, "--ca-semantic-warning"),
					danger: mix(t, "--ca-semantic-error"),
					info: mix(t, "--ca-semantic-info"),
				};
				for (const surface of ["--ca-surface-base", "--ca-surface-raised"]) {
					const bg = surfaceRgb(t, surface);
					for (const [tone, colour] of Object.entries(tones)) {
						const painted = evalColor(colour);
						expect(painted, `${tone}: ${colour}`).not.toBeNull();
						expect(
							ratio(compositeOver(painted!, bg), bg),
							`${tone} on ${surface}`
						).toBeGreaterThanOrEqual(4.5);
					}
				}
			});
});
