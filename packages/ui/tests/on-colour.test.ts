import { describe, expect, it } from "bun:test";
import { BUILTIN_PRESETS } from "../src/lib/theme/builtins.js";
import {
	generatePreset,
	hexToOklch,
	oklchToHex,
	onFill,
} from "../src/lib/utils/palette-generator.js";

// #829, ADR 0003: the text on a brand fill is solved, not picked. Every generated fill holds WCAG AA (the
// legal floor) AND APCA |Lc| 60 (the comfort target for labels), in light and dark, for the built-in presets
// and a fuzz set of seeds that includes the mid-tone traps (cyan #00afea, yellow, lime, orange). When neither
// white nor ink reaches it on the seed, the fill moves in lightness; the seed stays `--ca-brand-main`.

/** sRGB hex → linear-ish luminance per APCA-W3 0.0.98G (simple 2.4 exponent), independent of the library. */
function apcaY(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => (Number.parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.4);
	return 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
}
/** APCA Lc of text on a background (positive: dark on light; negative: light on dark). */
function apca(text: string, bg: string): number {
	const clamp = (y: number) => (y < 0.022 ? y + (0.022 - y) ** 1.414 : y);
	const yt = clamp(apcaY(text));
	const yb = clamp(apcaY(bg));
	if (Math.abs(yb - yt) < 0.0005) return 0;
	if (yb > yt) {
		const s = (yb ** 0.56 - yt ** 0.57) * 1.14;
		return s < 0.1 ? 0 : (s - 0.027) * 100;
	}
	const s = (yb ** 0.65 - yt ** 0.62) * 1.14;
	return s > -0.1 ? 0 : (s + 0.027) * 100;
}
function wcag(a: string, b: string): number {
	const lum = (hex: string) => {
		const [r, g, bl] = [1, 3, 5].map((i) => {
			const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
			return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
	};
	const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
}
const hex = (c: string) => oklchToHex(c);

function holds(fill: string, text: string, label: string) {
	const f = hex(fill);
	const t = hex(text);
	expect(wcag(f, t), `${label} WCAG`).toBeGreaterThanOrEqual(4.5);
	expect(Math.abs(apca(t, f)), `${label} APCA`).toBeGreaterThanOrEqual(60);
}

describe("solved on-colours (#829)", () => {
	it("the oracle reproduces the ADR's R2K numbers", () => {
		expect(apca("#000000", "#00afea")).toBeCloseTo(55.2, 0);
		expect(apca("#ffffff", "#0077a3")).toBeCloseTo(-79.6, 0);
		expect(wcag("#000000", "#00afea")).toBeCloseTo(8.32, 1);
	});

	const seeds: [string, number, number, number][] = [
		...BUILTIN_PRESETS.map(
			(p) => [p.id, p.hue, p.chroma, p.lightL] as [string, number, number, number]
		),
		...["#00afea", "#facc15", "#84cc16", "#f97316", "#ef4444", "#14b8a6"].map((h) => {
			const o = hexToOklch(h);
			return [h, o.h, o.c, o.l] as [string, number, number, number];
		}),
	];
	for (let h = 0; h < 360; h += 30)
		for (const c of [0.08, 0.16, 0.24])
			for (const l of [0.45, 0.6, 0.75]) seeds.push([`h${h} c${c} l${l}`, h, c, l]);

	it.each(seeds)("%s: fill and hover hold AA and Lc 60 in light and dark", (name, h, c, l) => {
		const t = generatePreset(h, c, l);
		holds(t.brandFill, t.brandContrast, `${name} light fill`);
		holds(t.brandFillHover, t.brandContrast, `${name} light hover`);
		holds(t.dark.brandFill, t.dark.brandContrast, `${name} dark fill`);
		holds(t.dark.brandFillHover, t.dark.brandContrast, `${name} dark hover`);
	});

	it("R2K cyan: the light fill moves darker under white text, the seed stays the brand main", () => {
		const o = hexToOklch("#00afea");
		const t = generatePreset(o.h, o.c, o.l);
		expect(hex(t.brandContrast)).toBe("#ffffff");
		expect(hexToOklch(hex(t.brandFill)).l).toBeLessThan(o.l - 0.05);
		expect(hex(t.brandMain)).toBe(
			hex(
				`oklch(${Math.round(o.l * 1000) / 1000} ${Math.round(o.c * 1000) / 1000} ${Math.round(o.h * 1000) / 1000})`
			)
		);
	});

	it("the error fill's text holds AA and Lc 60", () => {
		const t = generatePreset(55);
		holds("oklch(0.52 0.2 22)", t.semanticErrorContrast, "error");
	});
});

// #1478: a hand-set fill where neither text reaches the APCA target still keeps WCAG AA, the legal floor:
// a light error pink (#f7768e) took white at ~2.5:1 because white had the larger APCA |Lc|.
describe("onFill keeps the WCAG floor (#1478)", () => {
	it("a light pink error fill gets ink, at AA", () => {
		const o = hexToOklch("#f7768e");
		const text = hex(onFill(o.l, o.c, o.h));
		expect(wcag(text, "#f7768e")).toBeGreaterThanOrEqual(4.5);
	});
});
