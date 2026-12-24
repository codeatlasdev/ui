import { describe, expect, it } from "bun:test";
import {
	assignColors as assignChartColors,
	calmRamp,
	scaleColors,
	withContrast,
} from "../../src/lib/charts/colors.js";
import { simulateCvd } from "../../src/lib/testing/cvd.js";
import { contrastRatio, hexToOklch } from "../../src/lib/utils/palette-generator.js";

// #1129: chart colours an app can rely on. A category keeps its colour across charts, "Other" is one
// gray nobody else gets, every series reads >= 3:1 on the card (WCAG 1.4.11) without a CSS filter, and
// sequential and diverging scales have steps a person can tell apart.
const PALETTE = [
	"#f59e0b",
	"#3b82f6",
	"#22c55e",
	"#ef4444",
	"#a78bfa",
	"#06b6d4",
	"#f97316",
	"#84cc16",
];
const OTHER = "#737373";

describe("withContrast (#1129)", () => {
	it("darkens a colour until it reads 3:1 on a light card, keeping its hue", () => {
		for (const hex of PALETTE) {
			const out = withContrast(hex, "#ffffff");
			expect(contrastRatio(out, "#ffffff"), hex).toBeGreaterThanOrEqual(3);
			expect(Math.abs(hexToOklch(out).h - hexToOklch(hex).h), hex).toBeLessThan(8);
		}
	});
	it("lightens on a dark card and leaves a colour that already passes alone", () => {
		const dark = "#18181b";
		expect(contrastRatio(withContrast("#1e3a8a", dark), dark)).toBeGreaterThanOrEqual(3);
		expect(withContrast("#1d4ed8", "#ffffff")).toBe("#1d4ed8");
	});
});

describe("assignChartColors (#1129)", () => {
	const opts = { palette: PALETTE, other: OTHER };
	it("a key keeps its colour across charts with different categories", () => {
		const a = assignChartColors(["Pix", "Card", "Cash"], opts);
		const b = assignChartColors(["Boleto", "Cash", "Pix", "Transfer"], opts);
		expect(b.Pix).toBe(a.Pix);
		expect(b.Cash).toBe(a.Cash);
	});
	it("no two keys share a colour while the palette has room", () => {
		const keys = ["a", "b", "c", "d", "e", "f", "g", "h"];
		expect(new Set(Object.values(assignChartColors(keys, opts))).size).toBe(8);
	});
	it("Other is the one gray, and no other category gets it", () => {
		const out = assignChartColors(["Pix", "Outros", "Card", "other"], opts);
		expect(out.Outros).toBe(OTHER);
		expect(out.other).toBe(OTHER);
		for (const k of ["Pix", "Card"]) expect(out[k]).not.toBe(OTHER);
	});
	it("fixed pins a key, and the others avoid its colour", () => {
		const out = assignChartColors(["Revenue", "Cost", "Margin"], {
			...opts,
			fixed: { Revenue: "#3b82f6" },
		});
		expect(out.Revenue).toBe("#3b82f6");
		expect(out.Cost).not.toBe("#3b82f6");
		expect(out.Margin).not.toBe("#3b82f6");
	});
});

describe("scaleColors (#1129)", () => {
	const lightness = (hex: string) => hexToOklch(hex).l;
	for (const dark of [false, true])
		for (const steps of [3, 5, 7]) {
			it(`sequential, ${steps} steps, ${dark ? "dark" : "light"}: ordered, steps apart`, () => {
				const s = scaleColors("sequential", steps, { hue: 250, dark });
				expect(s).toHaveLength(steps);
				const l = s.map(lightness);
				for (let i = 1; i < l.length; i++) {
					// One direction (low -> high value), and a step a person can tell apart.
					expect(Math.abs(l[i] - l[i - 1])).toBeGreaterThanOrEqual(0.06);
					expect(Math.sign(l[i] - l[i - 1])).toBe(Math.sign(l[1] - l[0]));
				}
			});
			it(`diverging, ${steps} steps, ${dark ? "dark" : "light"}: two hues around a neutral middle`, () => {
				const s = scaleColors("diverging", steps, { hue: 250, dark });
				expect(s).toHaveLength(steps);
				const mid = hexToOklch(s[(steps - 1) / 2]);
				expect(mid.c).toBeLessThan(0.03);
				const [lo, hi] = [hexToOklch(s[0]), hexToOklch(s[steps - 1])];
				// Blue against orange: tells apart under red-green colour blindness, unlike red/green.
				expect(Math.abs(lo.h - hi.h)).toBeGreaterThan(120);
				for (let i = 1; i <= (steps - 1) / 2; i++)
					expect(Math.abs(lightness(s[i]) - lightness(s[i - 1]))).toBeGreaterThanOrEqual(0.06);
			});
		}
});

describe("readableOn (#776)", () => {
	it("picks black on a light fill and white on a dark one", async () => {
		const { readableOn } = await import("../../src/lib/utils/css-color.js");
		expect(readableOn("#f59e0b")).toBe("#000000");
		expect(readableOn("#fde68a")).toBe("#000000");
		expect(readableOn("#1e3a8a")).toBe("#ffffff");
		expect(readableOn("#8b5cf6")).toBe("#000000");
	});
});

// The soft look's series: derived from the brand, told apart with and without a colour deficiency.
describe("calmRamp", () => {
	const lab = (hex: string) => {
		const { l, c, h } = hexToOklch(hex);
		return [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
	};
	for (const card of ["#ffffff", "#1d1d21"])
		for (const brand of ["#d8430b", "#2563eb", "#8b5cf6", "#10b981", "#f59e0b", "#64748b"])
			it(`${brand} on ${card}: six series stay apart and read 3:1`, () => {
				const six = calmRamp(brand, card).slice(0, 6);
				for (const c of six) expect(contrastRatio(c, card), c).toBeGreaterThanOrEqual(3);
				for (const type of [null, "protan", "deutan", "tritan"] as const) {
					const seen = six.map((c) => lab(type ? simulateCvd(c, type) : c));
					for (let i = 0; i < 6; i++)
						for (let j = i + 1; j < 6; j++) {
							const gap = Math.hypot(...seen[i].map((v, k) => v - seen[j][k]));
							expect(gap, `${six[i]} ${six[j]} ${type}`).toBeGreaterThanOrEqual(
								type === "tritan" ? 0.07 : 0.08
							);
						}
				}
			});
});
