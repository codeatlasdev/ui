import { tokenRgba } from "../tokens/rgba.js";
import { LIGHT, type Palette } from "./board/shapes.js";

/** The colors of a picture or a canvas painting: plain `#rrggbb`, since neither can read the page's custom properties. */
export interface ExportTheme extends Palette {
	/** The page behind everything. */
	background: string;
	/** Edges and arrow heads. */
	edge: string;
}

export const EXPORT_LIGHT: ExportTheme = { ...LIGHT, background: "#fafaf9", edge: "#78716c" };

const hex = (rgba: readonly number[], over: readonly number[]) => {
	const a = rgba[3];
	return `#${[0, 1, 2]
		.map((i) =>
			Math.round(rgba[i] * a + over[i] * (1 - a))
				.toString(16)
				.padStart(2, "0")
		)
		.join("")}`;
};

/** A CSS system color as the page resolves it (`CanvasText` in forced-colors mode is the user's, not the default): a canvas cannot, only an element can. */
function systemColor(name: string): string {
	const probe = document.createElement("span");
	probe.style.color = name;
	document.body.append(probe);
	const [r, g, b] = (getComputedStyle(probe).color.match(/[\d.]+/g) ?? []).map(Number);
	probe.remove();
	return `#${[r, g, b]
		.map((v) =>
			Math.round(v ?? 0)
				.toString(16)
				.padStart(2, "0")
		)
		.join("")}`;
}

/**
 * The colors of the page right now (`--ca-*` tokens resolved to plain colors), for a picture or a Canvas2D
 * layer that matches the screen. `forcedColors`: the user's system colors instead (`Canvas`, `CanvasText`,
 * `Highlight`), which a canvas cannot read from the page, so they are resolved through an element. Browser only.
 */
export function pageTheme(o: { forcedColors?: boolean } = {}): ExportTheme {
	if (o.forcedColors) {
		const mark = systemColor("Highlight");
		return {
			text: systemColor("CanvasText"),
			surface: systemColor("Canvas"),
			border: systemColor("CanvasText"),
			edge: systemColor("CanvasText"),
			background: systemColor("Canvas"),
			presets: [mark, mark, mark, mark, mark, mark],
		};
	}
	const bg = tokenRgba("--ca-bg-default");
	const base = bg[3] > 0 ? bg.slice(0, 3) : [255, 255, 255];
	const c = (token: string) => hex(tokenRgba(token), base);
	return {
		text: c("--ca-text-primary"),
		surface: c("--ca-surface-base"),
		border: c("--ca-outline-default"),
		edge: c("--ca-outline-strong"),
		background: hex([...base, 1], base),
		presets: [
			c("--ca-semantic-error"),
			c("--ca-semantic-warning"),
			c("--ca-brand-main"),
			c("--ca-semantic-success"),
			c("--ca-semantic-info"),
			c("--ca-semantic-secondary"),
		],
	};
}
