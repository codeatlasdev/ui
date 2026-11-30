import { afterEach, describe, expect, it } from "vitest";
import { contrastRatio } from "../utils/palette-generator.js";
import { assignChartColors, chartPalette, chartScale } from "./palette.js";

// #1129 in the browser: the runtime palette against the real card colour of each preset and scheme.
const html = document.documentElement;
const PRESETS = ["amber", "ocean", "crimson", "cyan", "violet", "emerald", "rose", "slate"];

/** The card colour as the browser computes it (`oklch(L C H)`), read from an element, not from the palette code. */
function cardHex(): string {
	const probe = document.createElement("div");
	probe.style.background = "var(--ca-surface-raised)";
	document.body.append(probe);
	const bg = getComputedStyle(probe).backgroundColor;
	probe.remove();
	return bg;
}

afterEach(() => {
	html.removeAttribute("data-preset");
	html.classList.remove("dark");
});

describe("chart colours in the theme (#1129)", () => {
	for (const preset of PRESETS)
		for (const dark of [false, true])
			it(`${preset} ${dark ? "dark" : "light"}: every series >= 3:1 on the card`, () => {
				html.setAttribute("data-preset", preset);
				html.classList.toggle("dark", dark);
				const card = cardHex();
				for (const c of chartPalette()) expect(contrastRatio(c, card), c).toBeGreaterThanOrEqual(3);
			});

	it("Other takes the theme's gray; a category keeps its colour across two charts", () => {
		const a = assignChartColors(["Pix", "Card", "Outros"]);
		const b = assignChartColors(["Cash", "Pix", "Transfer", "Boleto"]);
		expect(a.Pix).toBe(b.Pix);
		expect(a.Outros).not.toBe(a.Pix);
		expect(Object.values(b)).not.toContain(a.Outros);
	});

	it("scales follow the scheme: light steps first on a light card, dark first on a dark one", () => {
		const light = chartScale("sequential", 5);
		html.classList.add("dark");
		const dark = chartScale("sequential", 5);
		const l = (hex: string) => Number.parseInt(hex.slice(1, 3), 16);
		expect(l(light[0])).toBeGreaterThan(l(light[4]));
		expect(l(dark[0])).toBeLessThan(l(dark[4]));
	});
});
