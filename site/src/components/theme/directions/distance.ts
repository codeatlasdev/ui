// How far apart two themes look, scheme by scheme: the grounds first (OKLab), then brand, shape, type and density.
// The surprise button promises a different theme each tap, so directions are held apart by this in a test.

import { toOklch } from "@codeatlasdev/ui/utils/color";
import type { StudioState } from "../studio-state";

/** OKLab distance between two `#rrggbb`. */
export function deltaE(a: string, b: string): number {
	const lab = (hex: string) => {
		const { l, c, h } = toOklch(hex) as { l: number; c: number; h: number };
		const rad = (h * Math.PI) / 180;
		return [l, c * Math.cos(rad), c * Math.sin(rad)];
	};
	const [x, y] = [lab(a), lab(b)];
	return Math.hypot(...x.map((v, i) => v - (y[i] as number)));
}

export interface Distance {
	/** Page plus card, the part of the screen that is seen first. */
	ground: number;
	total: number;
}

export function themeDistance(a: StudioState, b: StudioState, scheme: "light" | "dark"): Distance {
	const role = (s: StudioState, key: "background" | "surface") => s.colors[scheme][key] as string;
	const brand = (s: StudioState) => (scheme === "dark" && s.brandDark) || s.brand;
	const ground =
		deltaE(role(a, "background"), role(b, "background")) +
		0.7 * deltaE(role(a, "surface"), role(b, "surface"));
	const shape = 0.06 * Math.min(1, Math.abs(a.radius - b.radius));
	const type =
		(a.fonts.display === b.fonts.display ? 0 : 0.06) +
		(a.headingCase === b.headingCase ? 0 : 0.02) +
		(a.density === b.density ? 0 : 0.02);
	return { ground, total: ground + 0.3 * deltaE(brand(a), brand(b)) + shape + type };
}
