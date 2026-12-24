import { describe, expect, it } from "bun:test";
import { THEME_TS } from "../../src/cli/init-shared.ts";
import { BUILTIN_PRESETS } from "../../src/lib/theme/builtins.ts";
import {
	defaultPresetTokens,
	defineTheme,
	presetTokens,
	themeCSS,
} from "../../src/lib/theme/define.ts";
import { contrast } from "../../src/lib/utils/color.ts";
import { evalColor } from "../../src/lib/utils/css-color-mix.ts";

const hexOf = (rgb: readonly number[]) =>
	`#${rgb
		.map((v) =>
			Math.round(v * 255)
				.toString(16)
				.padStart(2, "0")
		)
		.join("")}`;

describe("look: calm", () => {
	it("is one switch, off unless asked", () => {
		expect(themeCSS(defineTheme({ look: "calm" }))).toContain("--ca-calm: 100%");
		expect(themeCSS(defineTheme())).not.toContain("--ca-calm");
	});

	it("quiets the menu row under the keyboard, only when asked", () => {
		expect(themeCSS(defineTheme({ look: "calm" }))).toContain(
			"--ca-highlight-bg: var(--ca-action-selected)"
		);
		expect(themeCSS(defineTheme())).not.toContain("--ca-highlight");
	});
});

describe("look: soft (#2777)", () => {
	const soft = themeCSS(defineTheme({ look: "soft" }));

	it("costs nothing until asked: the other looks carry none of it", () => {
		for (const css of [themeCSS(defineTheme()), themeCSS(defineTheme({ look: "calm" }))])
			expect(css).not.toMatch(/@layer ca\.look|--ca-soft/);
	});

	// #2803: on a card of the same surface, a fill alone leaves Glass looking like Ghost.
	it("keeps an edge and a shadow on a glass button of an opaque page", () => {
		const rule =
			soft.match(/:is\(\.ca-btn--glass, \.ca-icon-btn--glass\):not\(:disabled\) \{[^}]*\}/)?.[0] ??
			"";
		expect(rule).not.toMatch(/border-color: transparent|box-shadow: none/);
	});

	it("is calm too: no brand colour on position", () => {
		expect(soft).toContain("--ca-calm: 100%");
	});

	it("beats the components and loses to the CSS of an app", () => {
		// The layer comes last, and declaring the whole order here keeps it: this style is the first one of the page.
		expect(soft).toContain(
			"@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components, ca.look;"
		);
		// What an app may set on :root is written with no specificity, so its own value wins.
		for (const token of ["--ca-tabs-active-bg", "--ca-field-radius", "--ca-highlight-bg"]) {
			const block = soft.slice(0, soft.indexOf(token)).split("}").pop();
			expect(block, token).toContain(":where(");
		}
	});

	it("leaves forced colors to the components, which draw their own edges there", () => {
		expect(soft).toMatch(/@media not \(forced-colors: active\) \{\s*@layer ca\.look/);
	});

	it("stops at a part of the page that shows another theme, and gives back every token it set", () => {
		expect(soft).toMatch(/@scope \([^{]*\) to \(\[data-ca-look="off"\]\)/);
		for (const look of ["calm", "soft"] as const) {
			const css = themeCSS(defineTheme({ look }));
			const at = css.indexOf(':where([data-ca-look="off"]) {');
			const names = (text: string) =>
				[...text.matchAll(/(--ca-[\w-]+): /g)].map((m) => m[1]).sort();
			const given = names(css.slice(at, css.indexOf("}", at)));
			// The block before it is the one that sets them.
			expect(given, look).toContain("--ca-calm");
			expect(given, look).toEqual(names(css.slice(css.indexOf(":where(:root"), at)));
			// The lowest layer: what the stylesheet declares on the element wins over the reset.
			expect(css.slice(0, at), look).toEndWith("@layer ca.reset {\n");
		}
	});

	it("sees the material on <html>, the root of its scope", () => {
		// Inside `@scope` a selector with no `:scope` starts below the root.
		for (const [selector] of soft.matchAll(/^[^\n{]*\[data-style=[^\n{]*/gm))
			expect(selector).toStartWith(":is(:scope, :scope *)");
	});

	it("keeps a choice the theme makes", () => {
		const own = themeCSS(
			defineTheme({
				look: "soft",
				controlRadius: "sm",
				components: { field: { variant: "underline" } },
			})
		);
		expect(own).not.toContain("--ca-radius-control: var(--ca-radius-pill)");
		expect(own).not.toContain("--ca-field-shadow");
	});

	it("marks what is selected with ink that reads in every preset", () => {
		for (const { id } of BUILTIN_PRESETS) {
			const tokens = defaultPresetTokens(defineTheme({ look: "soft", defaultPreset: id }));
			for (const scheme of ["light", "dark"] as const) {
				const { "--ca-text-primary": ink, "--ca-surface-base": paper } = tokens[scheme];
				// Text on the mark (4.5:1), so the mark on the page (3:1) as well.
				expect(contrast(paper, ink), `${id} ${scheme}`).toBeGreaterThanOrEqual(7);
			}
		}
	});

	it("is on in a new app", () => {
		expect(THEME_TS).toContain('look: "soft"');
	});
});

describe("look: soft, one step per action", () => {
	const soft = themeCSS(defineTheme({ look: "soft" }));
	const rule = (selector: string) =>
		soft.split("\n").find((line) => line.startsWith(selector)) ?? "";

	it("gives a secondary button a deeper fill than a chip, and lifts a glass one", () => {
		expect(rule(":is(.ca-btn--outlined")).toContain("var(--ca-soft-fill)");
		expect(soft).toMatch(
			/\.ca-btn--glass, \.ca-icon-btn--glass\):not\(:disabled\) \{ background: light-dark\(var\(--ca-surface-raised\)/
		);
	});

	it("draws no edge on a disabled button, and keeps the app's disabled tokens", () => {
		const off = soft
			.split("\n")
			.filter((line) => line.includes(':is(:disabled, [aria-disabled="true"])'));
		expect(off).toHaveLength(2);
		for (const line of off) {
			expect(line).toContain("var(--ca-btn-disabled-border-color, transparent)");
			expect(line).toContain("var(--ca-btn-disabled-bg,");
		}
	});

	it("asks the charts for the brand ramp, and no other look does", () => {
		expect(soft).toContain("--ca-chart-ramp: brand");
		expect(themeCSS(defineTheme({ look: "calm" }))).not.toContain("--ca-chart-ramp: brand");
	});
});

// The fills the soft look writes itself, read as the browser mixes them: the label keeps 4.5:1 (WCAG 1.4.3).
describe("look: soft, label contrast on its button fills", () => {
	const soft = themeCSS(defineTheme({ look: "soft" }));
	// Every raised() fill has the dark mix as its second light-dark() side.
	const dark = [
		...soft.matchAll(
			/\.ca-icon-btn--glass\)[^{]*\{ background: light-dark\(.*?var\(--ca-text-primary\) (\d+)%, var\(--ca-surface-raised\)\)\);/g
		),
	].map((m) => Number(m[1]));

	it("has a dark fill at rest and a lighter one under the pointer", () => {
		expect(dark).toHaveLength(2);
		expect(dark[1]).toBeGreaterThan(dark[0] ?? 100);
	});

	for (const preset of BUILTIN_PRESETS)
		it(`${preset.id}: the text reads on a dark glass button`, () => {
			const t = presetTokens(preset).dark;
			const text = t["--ca-text-primary"] as string;
			for (const share of dark) {
				const fill = evalColor(
					`color-mix(in oklab, ${text} ${share}%, ${t["--ca-surface-raised"]})`
				);
				if (!fill) throw new Error("unreadable fill");
				expect(contrast(text, hexOf(fill.rgb))).toBeGreaterThanOrEqual(4.5);
			}
		});
});

// #2861: the line of a focused field is softer than ink, inside its halo; alone it still marks the focus (WCAG 1.4.11).
describe("look: soft, the line of a focused field", () => {
	const share = Number(
		themeCSS(defineTheme({ look: "soft" })).match(
			/\[data-ca-field-ring\] \{ --ca-edge-focus: color-mix\(in oklab, var\(--ca-text-primary\) (\d+)%/
		)?.[1]
	);

	for (const preset of BUILTIN_PRESETS)
		for (const scheme of ["light", "dark"] as const)
			it(`${preset.id} ${scheme}: 3:1 on every surface`, () => {
				const t = presetTokens(preset)[scheme] as Record<string, string>;
				for (const surface of ["base", "raised", "overlay"].map((s) => t[`--ca-surface-${s}`])) {
					const line = evalColor(
						`color-mix(in oklab, ${t["--ca-text-primary"]} ${share}%, ${surface})`
					);
					if (!line) throw new Error("unreadable line");
					expect(contrast(hexOf(line.rgb), surface)).toBeGreaterThanOrEqual(3);
				}
			});
});

// #2828: an app can already say it wants brand colour on position, which the next major stops assuming.
describe('look: "brand" (#2828)', () => {
	it("is today's style: the same CSS as no look", () => {
		expect(themeCSS(defineTheme({ look: "brand" }))).toBe(themeCSS(defineTheme()));
	});
});
