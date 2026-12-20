import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { plugin } from "bun";
import { THEME_BOOT } from "../../../../site/scripts/theme-boot.ts";
import { BUILTIN_PRESETS } from "../../src/lib/theme/builtins.ts";
import { presetContrastIssues } from "../../src/lib/theme/contrast.ts";
import { defineTheme, designDefaults, presetTokens, themeCSS } from "../../src/lib/theme/define.ts";
import { DESIGN_STYLES, designStyle } from "../../src/lib/theme/styles.ts";
import { THEME_PRESETS } from "../../src/lib/tokens/presets.ts";
import { contrast, wcagLevel } from "../../src/lib/utils/color.ts";

// "Apply to site" has two writers, a style page and the Theme Studio, and one reader family: the boot script that
// paints the stored theme before the first frame, and the editors that reopen on it. Each record must apply, read
// back with its meaning intact, and be undone by the other writer's Reset.

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const colorScheme = {
	preset: "amber",
	style: "solid",
	presets: ["amber", "ocean"],
	setStyle(s: string) {
		this.style = s;
	},
	setPreset(p: string) {
		this.preset = p;
	},
};

// The module reaches the package only for the theme engine and the colour-scheme store (a rune store a unit
// test cannot load): the engine is the real one, the store a plain object.
const engine = {
	BUILTIN_PRESETS,
	colorScheme,
	contrast,
	DESIGN_STYLES,
	defineTheme,
	designDefaults,
	designStyle,
	presetContrastIssues,
	presetTokens,
	THEME_PRESETS,
	themeCSS,
	wcagLevel,
};
plugin({
	name: "ui-engine-for-site-modules",
	setup: (build) => {
		build.module("@codeatlasdev/ui", () => ({ exports: engine, loader: "object" }));
	},
});

type Apply = typeof import("../../../../site/src/lib/apply-site.ts");
type Output = typeof import("../../../../site/src/components/theme/studio-output.ts");
let site: Apply;
let output: Output;
let DEFAULT_STATE: (typeof import("../../../../site/src/components/theme/studio-state.ts"))["DEFAULT_STATE"];
beforeAll(async () => {
	site = await import("../../../../site/src/lib/apply-site.ts");
	output = await import("../../../../site/src/components/theme/studio-output.ts");
	DEFAULT_STATE = (await import("../../../../site/src/components/theme/studio-state.ts"))
		.DEFAULT_STATE;
});

const KEY = "ca-site-studio";
const html = document.documentElement;

beforeEach(() => {
	localStorage.clear();
	document.head.innerHTML = "";
	for (const a of [...html.attributes]) html.removeAttribute(a.name);
	Object.assign(colorScheme, { preset: "amber", style: "solid" });
	(window as unknown as { __caSiteBoot?: number }).__caSiteBoot = undefined;
});

/** What the head script does with whatever is stored, before first paint. */
const boot = () => new Function(THEME_BOOT)();

describe("apply to site", () => {
	it("a style page's record applies, is read back as a style, and is cleared by Reset", () => {
		const id = "swiss";
		site.applyStyleToSite(id);
		const stored = JSON.parse(localStorage.getItem(KEY) as string);
		expect(stored.css.length).toBeGreaterThan(0);
		expect(site.appliedStyle()).toBe(id);
		expect(site.readApplied()?.share).toBeUndefined();
		expect(document.getElementById(KEY)?.textContent).toBe(stored.css);

		document.head.innerHTML = "";
		boot();
		expect(document.getElementById(KEY)?.textContent).toBe(stored.css);
		expect(html.getAttribute("data-style")).toBe(stored.style);

		site.resetSite();
		expect(localStorage.getItem(KEY)).toBeNull();
		expect(document.getElementById(KEY)).toBeNull();
	});

	it("a Studio record applies, keeps its share code and is not mistaken for a style", () => {
		const state = { ...DEFAULT_STATE, surface: "flat" as const };
		const applied = site.applyToSite(output.siteTheme(state, "amber"));
		expect(applied.share).toMatch(/^v\d+\./);
		expect(site.appliedStyle()).toBeNull();
		expect(site.readApplied()?.share).toBe(applied.share);
		expect(colorScheme.style).toBe("flat");

		document.head.innerHTML = "";
		boot();
		expect(document.getElementById(KEY)?.textContent).toBe(applied.css);
		expect(html.getAttribute("data-style")).toBe("flat");

		site.resetSite();
		expect(localStorage.getItem(KEY)).toBeNull();
		expect(colorScheme.style).toBe("solid");
	});

	it("a custom brand rides on the site's own preset id", () => {
		const custom = { ...DEFAULT_STATE, preset: "studio" };
		const t = output.siteTheme(custom, "amber");
		expect(t.preset).toBe("amber");
		expect(t.css).not.toContain('[data-preset="studio"]');
	});

	it("reads a record written before share and recipe existed, by what its `code` meant", () => {
		const base = {
			v: 1,
			css: ":root{}",
			preset: "ocean",
			style: "flat",
			prev: { preset: "amber", style: "solid" },
		};
		localStorage.setItem(KEY, JSON.stringify({ ...base, code: "style:swiss" }));
		expect(site.appliedStyle()).toBe("swiss");
		localStorage.setItem(KEY, JSON.stringify({ ...base, code: "v1.abcdef" }));
		expect(site.readApplied()).toMatchObject({ share: "v1.abcdef" });
		expect(site.appliedStyle()).toBeNull();
	});

	it("applying over another theme keeps what the visitor had first", () => {
		site.applyToSite({ css: ":root{--a:1}", preset: "ocean", style: "flat", share: "v1.a" });
		site.applyToSite({ css: ":root{--a:2}", preset: "amber", style: "glass", share: "v1.b" });
		expect(site.readApplied()?.prev).toEqual({ preset: "amber", style: "solid" });
	});
});
