import { describe, expect, it } from "bun:test";
import {
	clsFindings,
	fromDetect,
	fromMessages,
	themeFlashFindings,
} from "../../src/lib/testing/audit-detectors.ts";
import { focusFindings } from "../../src/lib/testing/audit-focus.ts";

// #1071 item 6: the detectors that had to be calibrated, as pure functions over measured data.

describe("themeFlashFindings", () => {
	const DARK = "rgb(18, 18, 24)";
	it("ignores the transparent frames before the first paint (the 108 false findings)", () => {
		const f = themeFlashFindings({
			firstPaintAt: 40,
			frames: [
				{ t: 5, background: "rgba(0, 0, 0, 0)" },
				{ t: 20, background: "rgb(255, 255, 255)" },
				{ t: 45, background: DARK },
				{ t: 80, background: DARK },
			],
		});
		expect(f).toEqual([]);
	});

	it("flags a frame after the first paint that wears another background", () => {
		const f = themeFlashFindings({
			firstPaintAt: 40,
			frames: [
				{ t: 45, background: DARK },
				{ t: 80, background: "rgb(255, 255, 255)" },
				{ t: 96, background: DARK },
			],
		});
		expect(f).toHaveLength(1);
		expect(f[0]).toMatchObject({ rule: "theme-flash", severity: "serious", selector: "html" });
		expect(f[0].message).toContain("rgb(255, 255, 255)");
		expect(f[0].message).toContain("80");
	});

	it("takes a transparent html at first paint as no reference until it has a colour", () => {
		const f = themeFlashFindings({
			firstPaintAt: 10,
			frames: [
				{ t: 12, background: "rgba(0, 0, 0, 0)" },
				{ t: 30, background: DARK },
				{ t: 60, background: DARK },
			],
		});
		expect(f).toEqual([]);
	});

	it("compares colours by value, within a channel tolerance", () => {
		const frames = [
			{ t: 50, background: "rgb(18, 18, 24)" },
			{ t: 70, background: "rgba(19, 18, 24, 1)" },
		];
		expect(themeFlashFindings({ firstPaintAt: 0, frames })).toEqual([]);
		expect(themeFlashFindings({ firstPaintAt: 0, frames, tolerance: 0 })).toHaveLength(1);
	});

	it("compares colours it cannot parse as text", () => {
		const f = themeFlashFindings({
			firstPaintAt: 0,
			frames: [
				{ t: 1, background: "oklch(0.2 0.01 250)" },
				{ t: 2, background: "oklch(0.2 0.01 250)" },
				{ t: 3, background: "oklch(0.98 0 0)" },
			],
		});
		expect(f).toHaveLength(1);
	});

	it("has nothing to say about a page that never painted", () => {
		expect(themeFlashFindings({ firstPaintAt: 500, frames: [{ t: 5, background: DARK }] })).toEqual(
			[]
		);
	});
});

describe("focusFindings", () => {
	const viewport = { width: 390, height: 844 };
	const ring = { outlineWidth: 2, outlineStyle: "solid", boxShadow: "none" };
	const stop = (over: object = {}) => ({
		selector: "button.save",
		rect: { x: 20, y: 100, width: 80, height: 40 },
		...ring,
		...over,
	});
	const skip = (over: object = {}) =>
		stop({
			selector: "a.skip",
			label: "Skip to content",
			href: "#main",
			rect: { x: -9999, y: 0, width: 120, height: 32 },
			...over,
		});

	it("passes visible stops with an indicator", () => {
		expect(focusFindings({ viewport, stops: [stop()] })).toEqual([]);
	});

	it("ignores the skip link parked off screen", () => {
		expect(focusFindings({ viewport, stops: [skip(), stop()] })).toEqual([]);
		expect(
			focusFindings({ viewport, stops: [skip({ label: "Pular para o conteúdo", href: "#c" })] })
		).toEqual([]);
	});

	it("flags another control that takes focus off screen", () => {
		const f = focusFindings({
			viewport,
			stops: [
				stop({
					selector: "a.offcanvas",
					href: "/menu",
					rect: { x: -400, y: 10, width: 200, height: 40 },
				}),
			],
		});
		expect(f).toHaveLength(1);
		expect(f[0]).toMatchObject({
			rule: "focus-offscreen",
			severity: "serious",
			selector: "a.offcanvas",
		});
	});

	it("a link to an anchor that is not a skip link is not exempt", () => {
		const f = focusFindings({
			viewport,
			stops: [
				stop(),
				stop({
					selector: "a.toc",
					label: "Section 3",
					href: "#s3",
					rect: { x: 500, y: 10, width: 50, height: 20 },
				}),
			],
		});
		expect(f.map((x) => x.rule)).toEqual(["focus-offscreen"]);
	});

	it("flags an on-screen stop with no focus indicator", () => {
		const f = focusFindings({
			viewport,
			stops: [stop({ outlineStyle: "none", outlineWidth: 0, boxShadow: "none" })],
		});
		expect(f).toHaveLength(1);
		expect(f[0].rule).toBe("focus-indicator");
	});

	it("takes a box-shadow ring as an indicator", () => {
		expect(
			focusFindings({
				viewport,
				stops: [
					stop({
						outlineStyle: "none",
						outlineWidth: 0,
						boxShadow: "rgb(0, 0, 255) 0px 0px 0px 2px",
					}),
				],
			})
		).toEqual([]);
	});

	// #1860: a field draws focus on its wrapper (`data-ca-field-ring` halo, `data-ca-ring` outline), not on the input.
	const bare = { outlineStyle: "none", outlineWidth: 0, boxShadow: "none" };
	it("takes the ring a field's wrapper draws as the input's indicator", () => {
		const halo = { ...bare, boxShadow: "rgb(0, 0, 255) 0px 0px 0px 2px" };
		const outline = { ...bare, outlineStyle: "solid", outlineWidth: 2 };
		for (const wrap of [halo, outline])
			expect(focusFindings({ viewport, stops: [stop({ ...bare, ring: wrap })] })).toEqual([]);
	});

	it("a wrapper that draws nothing does not count", () => {
		const f = focusFindings({ viewport, stops: [stop({ ...bare, ring: bare })] });
		expect(f.map((x) => x.rule)).toEqual(["focus-indicator"]);
	});

	// The start of a ring transition, read as computed style: a shadow is there but paints nothing.
	it("a transparent or zero-size shadow is not a ring", () => {
		for (const boxShadow of [
			"oklab(0 0 0 / 0) 0px 0px 0px 0px",
			"rgba(0, 0, 0, 0) 0px 0px 0px 2px",
			"rgb(0, 0, 255) 0px 0px 0px 0px",
			"transparent 0px 0px 0px 3px",
		])
			expect(
				focusFindings({ viewport, stops: [stop({ ...bare, ring: { ...bare, boxShadow } })] }).map(
					(x) => x.rule
				)
			).toEqual(["focus-indicator"]);
	});

	it("any visible layer of a stacked shadow is a ring", () => {
		const boxShadow = "oklab(0 0 0 / 0) 0px 0px 0px 0px, oklch(0.81 0.13 264.2) 0px 0px 0px 2px";
		expect(focusFindings({ viewport, stops: [stop({ ...bare, boxShadow })] })).toEqual([]);
	});
});

describe("clsFindings", () => {
	it("passes at or below the limit", () => {
		expect(clsFindings({ total: 0.1, native: true })).toEqual([]);
	});
	it("fails above it as serious when Chromium measured it", () => {
		const f = clsFindings({ total: 0.17, native: true });
		expect(f[0]).toMatchObject({ rule: "cls", severity: "serious" });
		expect(f[0].message).toContain("0.170");
	});
	it("only notes an estimate (WebKit has no layout-shift entry)", () => {
		expect(clsFindings({ total: 0.5, native: false })[0].severity).toBe("moderate");
	});
	it("takes the limit as an option", () => {
		expect(clsFindings({ total: 0.17, native: true, max: 0.25 })).toEqual([]);
	});
});

describe("adapters", () => {
	it("fromDetect maps error to serious and warn to moderate", () => {
		const f = fromDetect([
			{ detector: "gutter", severity: "error", message: "m", selector: "main" },
			{ detector: "cls", severity: "warn", message: "w" },
		]);
		expect(f).toEqual([
			{ rule: "gutter", severity: "serious", message: "m", selector: "main" },
			{ rule: "cls", severity: "moderate", message: "w", selector: undefined },
		]);
	});
	it("fromMessages gives each message the rule and the severity", () => {
		expect(fromMessages("overflow-x", ["a", "b"])).toEqual([
			{ rule: "overflow-x", severity: "serious", message: "a" },
			{ rule: "overflow-x", severity: "serious", message: "b" },
		]);
		expect(fromMessages("x", ["a"], "minor")[0].severity).toBe("minor");
	});
});
