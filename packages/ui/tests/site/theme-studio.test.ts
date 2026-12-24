import "../_helpers/studio-package.js";
import { describe, expect, it } from "bun:test";
import { toOklch } from "../../src/lib/utils/color.js";

const { randomLook, themeFromPrompt } =
	await import("../../../../site/src/components/theme/generate.js");
const { LOOKS } = await import("../../../../site/src/components/theme/looks.js");

import { FONTS, familyOf, stackOf } from "../../../../site/src/components/theme/fonts.js";
import { extractCode } from "../../../../site/src/components/theme/panels/output-model.js";
import {
	COALESCE_MS,
	commit,
	createHistory,
	redo,
	undo,
} from "../../../../site/src/components/theme/studio-history.js";
import {
	DEFAULT_STATE,
	decodeState,
	encodeState,
	STUDIO_PRESET,
	type StudioState,
	sanitizeState,
	stateFromRecipe,
	toThemeOptions,
} from "../../../../site/src/components/theme/studio-state.js";
import { defineTheme, themeCSS } from "../../src/lib/theme/define.js";
import { DESIGN_STYLES, designStyle } from "../../src/lib/theme/styles.js";

const edit = (p: Partial<StudioState>): StudioState => ({
	...structuredClone(DEFAULT_STATE),
	...p,
});

describe("studio state → ThemeOptions", () => {
	it("maps each control onto its ThemeOptions key and compiles through the real engine", () => {
		const s = edit({
			brand: "#e8590c",
			radius: 1.2,
			density: "compact",
			elevation: "hard",
			fontScale: 1.1,
			motionScale: 0.5,
			fonts: { body: '"Inter", sans-serif' },
		});
		const o = toThemeOptions(s);
		expect(o.presets?.[0]).toMatchObject({ id: STUDIO_PRESET, color: "#e8590c" });
		expect(o.radius).toBe(1.2);
		expect(o.density).toBe("compact");
		expect(o.typography?.scale).toBe(1.1);
		expect(o.motion?.scale).toBe(0.5);
		const css = themeCSS(defineTheme(o));
		expect(css).toContain('[data-preset="studio"]');
		expect(css).toContain("--ca-radius-scale: 1.2");
		expect(css).toContain("--ca-density: 0.75");
		expect(css).toContain("--ca-motion-scale: 0.5");
		expect(css).toContain('--ca-font-sans: "Inter", sans-serif');
	});

	it("emits nothing for a default state beyond the preset choice", () => {
		const o = toThemeOptions(edit({ preset: "ocean" }));
		expect(o).toEqual({ defaultPreset: "ocean", defaultScheme: "system", defaultStyle: "solid" });
	});

	it("hand-picked roles land in the preset's per-scheme colors", () => {
		const o = toThemeOptions(
			edit({ colors: { light: { text: "#111111" }, dark: { background: "#101018" } } })
		);
		expect(o.presets?.[0]?.colors?.light).toMatchObject({ text: "#111111" });
		expect(o.presets?.[0]?.colors?.dark).toMatchObject({ background: "#101018" });
		expect(() => defineTheme(o)).not.toThrow();
	});
});

describe("inputs and buttons", () => {
	it("field look, height, border and error ring reach components.field and textField", () => {
		const o = toThemeOptions(
			edit({ fieldVariant: "filled", controlHeight: 40, fieldBorder: 2, fieldErrorRing: false })
		);
		expect(o.components?.field).toEqual({ variant: "filled", height: "40px", borderWidth: "2px" });
		expect(o.components?.textField).toEqual({ errorRing: "none" });
		const css = themeCSS(defineTheme(o));
		expect(css).toContain("--ca-field-height: 40px");
		expect(css).toContain("--ca-field-border-width: 2px");
	});

	it("survive the share code and drop out-of-range values", () => {
		const s = edit({
			fieldVariant: "underline",
			controlHeight: 32,
			fieldBorder: 1.5,
			fieldErrorRing: false,
		});
		expect(decodeState(encodeState(s))).toEqual(s);
		const bad = sanitizeState({ controlHeight: 200, fieldBorder: -1, fieldErrorRing: "yes" });
		expect([bad.controlHeight, bad.fieldBorder, bad.fieldErrorRing]).toEqual([
			undefined,
			undefined,
			undefined,
		]);
	});
});

describe("share code", () => {
	it("round-trips a rich state exactly", () => {
		const s = edit({
			base: "brutalism",
			brand: "#16a34a",
			brandDark: "#4ade80",
			scheme: "light",
			surface: "flat",
			radius: 0.2,
			density: 1.1,
			paper: "grid",
			fonts: { body: "Inter, sans-serif", mono: "monospace" },
			type: { label: { size: "12px", tracking: "0.04em", weight: 600 } },
			colors: { light: { text: "#101010" }, dark: {} },
			headingCase: "uppercase",
		});
		expect(decodeState(encodeState(s))).toEqual(s);
	});

	it("opens links shared before chart accents exactly as they were", () => {
		for (const code of [
			"v1.eyJicmFuZCI6IiM3YWEyZjciLCJjb2xvcnMiOnsibGlnaHQiOnt9LCJkYXJrIjp7ImJhY2tncm91bmQiOiIjMWExYjI2Iiwic3Vua2VuIjoiIzExMTIxYyIsInN1cmZhY2UiOiIjMjMyNDMwIiwib3ZlcmxheSI6IiMyZDJlM2EiLCJ0ZXh0IjoiI2MwY2FmNSIsInRleHRTZWNvbmRhcnkiOiIjYTliMWQ2IiwiYm9yZGVyIjoiIzU2NWY4OSJ9fSwicmFkaXVzIjowLjYsImZvbnRzIjp7Im1vbm8iOiJcIkpldEJyYWlucyBNb25vXCIsIHVpLW1vbm9zcGFjZSwgJ1NGTW9uby1SZWd1bGFyJywgTWVubG8sIENvbnNvbGFzLCBtb25vc3BhY2UifX0",
			"v1.eyJiYXNlIjoiZWRpdG9yaWFsIiwiYnJhbmQiOiIjYjQ0NTFmIiwic2NoZW1lIjoibGlnaHQiLCJyYWRpdXMiOjAuMjUsImZvbnRzIjp7ImJvZHkiOiJcIlNvdXJjZSBTZXJpZiA0XCIsIHVpLXNlcmlmLCBHZW9yZ2lhLCBDYW1icmlhLCAnVGltZXMgTmV3IFJvbWFuJywgc2VyaWYiLCJkaXNwbGF5IjoiXCJQbGF5ZmFpciBEaXNwbGF5XCIsIHVpLXNlcmlmLCBHZW9yZ2lhLCBDYW1icmlhLCAnVGltZXMgTmV3IFJvbWFuJywgc2VyaWYifX0",
		])
			expect(encodeState(decodeState(code) as StudioState)).toBe(code);
	});

	it("is tiny for a default theme and rejects garbage and other versions", () => {
		expect(encodeState(DEFAULT_STATE).length).toBeLessThan(12);
		expect(decodeState(encodeState(DEFAULT_STATE))).toEqual(DEFAULT_STATE);
		expect(decodeState("nope")).toBeNull();
		expect(decodeState("v9.e30")).toBeNull();
		expect(decodeState("v1.!!!")).toBeNull();
	});
});

describe("sanitizeState", () => {
	it("drops out-of-range and wrong-typed fields one by one without losing the valid ones", () => {
		const s = sanitizeState({
			brand: "#abcdef",
			radius: 99,
			density: "huge",
			scheme: "light",
			surface: 7,
		});
		expect(s.brand).toBe("#abcdef");
		expect(s.scheme).toBe("light");
		expect(s.radius).toBe(DEFAULT_STATE.radius);
		expect(s.density).toBe(DEFAULT_STATE.density);
		expect(s.surface).toBe(DEFAULT_STATE.surface);
	});

	it("never lets a declaration breakout reach CSS or generated code", () => {
		const s = sanitizeState({
			fonts: { body: "x; } body { display:none", mono: "a`b" },
			colors: { light: { text: "red; background: url(x)", border: "#fff" } },
			headingTracking: "1px}",
		});
		expect(s.fonts).toEqual({});
		expect(s.colors.light).toEqual({ border: "#fff" });
		expect(s.headingTracking).toBe("");
	});

	it("treats non-objects as the default", () => {
		expect(sanitizeState(null)).toEqual(DEFAULT_STATE);
		expect(sanitizeState("x")).toEqual(DEFAULT_STATE);
	});
});

describe("history", () => {
	const a = edit({ radius: 0.1 });
	const b = edit({ radius: 0.2 });
	const c = edit({ brand: "#000000" });

	it("undoes and redoes, and a new edit clears the redo stack", () => {
		let h = createHistory(DEFAULT_STATE);
		h = commit(h, a, "radius", 0);
		h = commit(h, c, "brand", 10_000);
		h = undo(h);
		expect(h.present).toEqual(a);
		h = redo(h);
		expect(h.present).toEqual(c);
		h = undo(undo(h));
		expect(h.present).toEqual(DEFAULT_STATE);
		h = commit(h, b, "radius", 20_000);
		expect(h.future).toEqual([]);
	});

	it("coalesces a drag of one control into a single undo step", () => {
		let h = createHistory(DEFAULT_STATE);
		for (let i = 1; i <= 20; i++) h = commit(h, edit({ radius: i / 10 }), "radius", i * 10);
		expect(h.past).toHaveLength(1);
		expect(undo(h).present).toEqual(DEFAULT_STATE);
		// a pause longer than the window starts a new step
		h = commit(h, edit({ radius: 0.05 }), "radius", 20 * 10 + COALESCE_MS + 1);
		expect(h.past).toHaveLength(2);
	});

	it("ignores a commit that changes nothing", () => {
		const h = createHistory(DEFAULT_STATE);
		expect(commit(h, structuredClone(DEFAULT_STATE), "x", 0)).toBe(h);
	});
});

describe("looks", () => {
	it("has distinct ids and compiles every look through the real engine", () => {
		expect(new Set(LOOKS.map((l) => l.id)).size).toBe(LOOKS.length);
		for (const l of LOOKS) {
			const css = themeCSS(defineTheme(toThemeOptions(l.state as StudioState)));
			expect(css, l.id).toContain('[data-preset="studio"]');
		}
	});

	it("does not lose authored role colors to sanitizing", () => {
		const bone = LOOKS.find((l) => l.id === "bone") as (typeof LOOKS)[number];
		const { light, dark } = (bone.state as StudioState).colors;
		expect(light.background).toMatch(/^#[0-9a-f]{6}$/);
		expect(dark.background).toMatch(/^#[0-9a-f]{6}$/);
		expect(light.textHint).toBeDefined();
	});

	it("survives a share-code round trip", () => {
		for (const l of LOOKS) {
			const full = l.state as StudioState;
			expect(decodeState(encodeState(full))).toEqual(full);
		}
	});
});

describe("fonts", () => {
	it("recognises the stack it printed and nothing else", () => {
		for (const f of FONTS) expect(familyOf(stackOf(f))?.id).toBe(f.id);
		expect(familyOf("Comic Sans MS, cursive")).toBeNull();
		expect(familyOf(undefined)).toBeNull();
	});
});

describe("generate", () => {
	it("maps colour and mood words onto knobs", () => {
		const { state, matched } = themeFromPrompt("dark blue rounded");
		expect(state.scheme).toBe("dark");
		expect(state.brand).toMatch(/^#[0-9a-f]{6}$/);
		const { h } = toOklch(state.brand as string) as { h: number };
		expect(h).toBeGreaterThan(230);
		expect(h).toBeLessThan(290);
		expect(state.radius as number).toBeGreaterThan(0.8);
		expect(matched.length).toBeGreaterThanOrEqual(3);
	});

	it("understands a hex colour and Portuguese", () => {
		expect(themeFromPrompt("brand #e8590c").state.brand).toBe("#e8590c");
		expect(themeFromPrompt("tema escuro verde").state.scheme).toBe("dark");
	});

	it("returns the default for text it does not understand and never throws on junk", () => {
		expect(themeFromPrompt("").matched).toEqual([]);
		expect(themeFromPrompt("zzz qqq").state).toEqual(DEFAULT_STATE);
		expect(() => themeFromPrompt("x; } body{display:none} #zzzzzz".repeat(50))).not.toThrow();
	});

	it("every prompt result compiles through the real engine", () => {
		for (const p of [
			"retro terminal green phosphor",
			"brutalist yellow loud",
			"calm editorial paper",
			"neon cyberpunk",
			"soft pastel playful",
		])
			expect(
				() => themeCSS(defineTheme(toThemeOptions(themeFromPrompt(p).state as StudioState))),
				p
			).not.toThrow();
	});

	it("randomLook is deterministic per seed, varies across seeds and always compiles", () => {
		expect(randomLook(7)).toEqual(randomLook(7));
		expect(
			new Set([1, 2, 3, 4, 5, 6].map((n) => JSON.stringify(randomLook(n)))).size
		).toBeGreaterThan(3);
		for (let n = 0; n < 40; n++)
			expect(() => themeCSS(defineTheme(toThemeOptions(randomLook(n))))).not.toThrow();
	});
});

describe("extractCode", () => {
	it("pulls the code out of a URL, a fragment and a bare code", () => {
		for (const input of [
			"https://x/theme/#t=v1.abc_-9",
			"#t=v1.abc_-9",
			"t=v1.abc_-9",
			"  v1.abc_-9\n",
		])
			expect(extractCode(input), input).toBe("v1.abc_-9");
	});

	it("is null for anything else", () => {
		for (const input of ["", "hello", "https://x/theme/", "v1."])
			expect(extractCode(input), input).toBeNull();
	});
});

describe("stateFromRecipe", () => {
	// A style page applies a recipe to the site. The state must compile to the recipe itself:
	// the studio's own surface/scheme/brand defaults may not overwrite what the recipe sets.
	for (const id of Object.keys(DESIGN_STYLES) as (keyof typeof DESIGN_STYLES)[]) {
		it(`${id}: compiles to designStyle(${id})`, () => {
			const recipe = DESIGN_STYLES[id].theme;
			const s = stateFromRecipe(id, recipe.defaultStyle);
			const mine = toThemeOptions(s);
			const flat = id === "default" ? mine : designStyle(id, mine);
			expect(flat.defaultStyle).toBe(recipe.defaultStyle ?? "solid");
			expect(flat.presets).toBeUndefined();
			expect(s.base).toBe(id);
			expect(s.preset).not.toBe(STUDIO_PRESET);
		});
	}
});
