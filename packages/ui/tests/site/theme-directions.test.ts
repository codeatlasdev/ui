import "../_helpers/studio-package.js";
import { describe, expect, it } from "bun:test";
import type { StudioState } from "../../../../site/src/components/theme/studio-state.js";
import { contrastFailures } from "../_helpers/studio-contrast.js";

const { randomLook, directionOf, themeFromPrompt } =
	await import("../../../../site/src/components/theme/generate.js");
const { compose, DIRECTIONS } =
	await import("../../../../site/src/components/theme/directions/index.js");
const { paperOf } = await import("../../../../site/src/components/theme/directions/compose.js");
const { themeDistance, deltaE } =
	await import("../../../../site/src/components/theme/directions/distance.js");
const { LOOKS } = await import("../../../../site/src/components/theme/looks.js");
const { familyOf } = await import("../../../../site/src/components/theme/fonts.js");
const { decodeState, encodeState } =
	await import("../../../../site/src/components/theme/studio-state.js");

/** Floors of `themeDistance`: the grounds alone, and the whole theme. */
const MIN_GROUND = 0.045;
const MIN_TOTAL = 0.2;

describe("directions", () => {
	it("are at least 15, each traceable by its page colour", () => {
		expect(DIRECTIONS.length).toBeGreaterThanOrEqual(15);
		expect(new Set(DIRECTIONS.map((d) => d.name)).size).toBe(DIRECTIONS.length);
		expect(new Set(DIRECTIONS.map((d) => paperOf(d.palette))).size).toBe(DIRECTIONS.length);
		for (const d of DIRECTIONS) expect(directionOf(compose(d))?.id).toBe(d.id);
	});

	for (const scheme of ["light", "dark"] as const)
		it(`no two look alike in ${scheme}`, () => {
			const close: string[] = [];
			for (const [i, a] of DIRECTIONS.entries())
				for (const b of DIRECTIONS.slice(i + 1)) {
					const { ground, total } = themeDistance(compose(a), compose(b), scheme);
					if (ground < MIN_GROUND || total < MIN_TOTAL)
						close.push(`${a.id} ~ ${b.id}: ground ${ground.toFixed(3)} total ${total.toFixed(3)}`);
				}
			expect(close).toEqual([]);
		});

	it("draws the first two chart series in colours that can be told apart, light and dark", () => {
		const close: string[] = [];
		for (const d of DIRECTIONS) {
			const { brand, brandDark, accents } = compose(d);
			for (const [scheme, first] of [
				["light", brand],
				["dark", brandDark ?? brand],
			] as const)
				if (deltaE(first, accents?.[0] as string) < 0.12) close.push(`${d.id} ${scheme}`);
		}
		expect(close).toEqual([]);
	});

	for (const d of DIRECTIONS)
		it(`${d.id}: every brand shift and shape passes contrast, light and dark`, () => {
			for (const shape of d.shapes.keys())
				for (const [hue, light] of [
					[0, 0],
					[-4, -0.01],
					[4, 0.01],
				])
					expect(contrastFailures(compose(d, { shape, hue, light }))).toEqual([]);
		});

	it("draw only with families the site serves", () => {
		for (const d of DIRECTIONS) {
			const { fonts } = compose(d);
			for (const stack of [fonts.display, fonts.body, fonts.mono])
				expect(familyOf(stack)?.google, `${d.id} ${stack}`).toBeUndefined();
		}
	});

	it("survive the share code, chart accents included", () => {
		for (let seed = 0; seed < 50; seed++) {
			const state = randomLook(seed);
			expect(state.accents?.length).toBeGreaterThan(0);
			expect(decodeState(encodeState(state))).toEqual(state);
		}
	});

	it("every curated look passes contrast", () => {
		for (const l of LOOKS) expect(contrastFailures(l.state as StudioState), l.id).toEqual([]);
	});
});

describe("surprise me", () => {
	it("draws every direction once before any returns, none within ten", () => {
		let previous = randomLook(0);
		const drawn: string[] = [];
		for (let seed = 1; seed <= 600; seed++) {
			previous = randomLook(seed, previous, drawn);
			const id = directionOf(previous)?.id as string;
			expect(drawn.slice(-10)).not.toContain(id);
			drawn.push(id);
		}
		for (let at = 0; at < 600; at += DIRECTIONS.length)
			expect(new Set(drawn.slice(at, at + DIRECTIONS.length)).size).toBe(DIRECTIONS.length);
	});

	it("no direction draws a frame", () => {
		for (const d of DIRECTIONS) {
			const { borderWidth, borderStrong, colors } = compose(d);
			expect([borderWidth, borderStrong <= 2], d.id).toEqual([1, true]);
			expect(colors?.light.border, d.id).not.toBe(colors?.light.borderStrong);
		}
	});

	it("never follows a theme with one of its family, and changes at a glance", () => {
		let previous = randomLook(0);
		const seen = new Set<string>();
		for (let seed = 1; seed <= 600; seed++) {
			const next = randomLook(seed, previous);
			const [a, b] = [directionOf(previous), directionOf(next)];
			expect(b?.family).not.toBe(a?.family);
			for (const scheme of ["light", "dark"] as const)
				expect(
					themeDistance(previous, next, scheme).total,
					`${a?.id} -> ${b?.id} ${scheme}`
				).toBeGreaterThan(0.17);
			seen.add(b?.id as string);
			previous = next;
		}
		expect(seen.size).toBe(DIRECTIONS.length);
	});
});

describe("prompt", () => {
	for (const [prompt, id] of [
		["a calm notes app", "meadow"],
		["um app de banco", "ledger"],
		["something playful", "sorbet"],
		["brutal", "butter"],
		["night cockpit", "ink-lime"],
		["cafeteria", "espresso"],
		["coffee shop", "espresso"],
		["saúde e bem-estar", "clay"],
		["japanese stationery", "meadow"],
	] as const)
		it(`"${prompt}" lands on ${id} and passes contrast`, () => {
			const { state, name } = themeFromPrompt(prompt);
			expect(name).toBe(DIRECTIONS.find((d) => d.id === id)?.name);
			expect(contrastFailures(state as StudioState)).toEqual([]);
		});

	it("a named colour and scheme win over the direction", () => {
		const { state } = themeFromPrompt("light green bank");
		expect(state.scheme).toBe("light");
		expect(state.brand).toBe("#2f9e5b");
	});
});
