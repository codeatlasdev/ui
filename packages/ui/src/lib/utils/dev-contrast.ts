import { DEV } from "esm-env";
import { devWarn } from "./dev-warn.js";

type RGBA = [number, number, number, number];

let ctx: CanvasRenderingContext2D | null | undefined;
/** Any CSS colour the browser resolves (oklch, color-mix, hex) as 0..255 sRGB and 0..1 alpha. */
function rgba(color: string): RGBA | null {
	if (ctx === undefined) {
		const c = document.createElement("canvas");
		c.width = c.height = 1;
		ctx = c.getContext("2d", { willReadFrequently: true });
	}
	if (!ctx || !color || color === "transparent")
		return color === "transparent" ? [0, 0, 0, 0] : null;
	ctx.clearRect(0, 0, 1, 1);
	ctx.fillStyle = "#000";
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, 1, 1);
	const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
	return [r, g, b, a / 255];
}

const over = (top: RGBA, under: RGBA): RGBA => [
	top[0] * top[3] + under[0] * (1 - top[3]),
	top[1] * top[3] + under[1] * (1 - top[3]),
	top[2] * top[3] + under[2] * (1 - top[3]),
	1,
];
const lum = (c: RGBA) =>
	[c[0], c[1], c[2]]
		.map((v) => v / 255)
		.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
		.reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);

/**
 * WCAG contrast of an element's text on what is painted behind it: its background composited over every
 * ancestor's until an opaque one (the page canvas is white). Null when a colour cannot be read.
 */
export function checkContrast(el: HTMLElement): { ratio: number; fg: string; bg: string } | null {
	const layers: RGBA[] = [];
	for (let n: Element | null = el; n; n = n.parentElement) {
		const c = rgba(getComputedStyle(n).backgroundColor);
		if (!c) return null;
		if (c[3] > 0) layers.push(c);
		if (c[3] >= 1) break;
	}
	let bg: RGBA = [255, 255, 255, 1];
	for (const l of layers.reverse()) bg = over(l, bg);
	const color = getComputedStyle(el).color;
	const fgRaw = rgba(color);
	if (!fgRaw) return null;
	const fg = over(fgRaw, bg);
	const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
	const hex = (c: RGBA) =>
		`#${c
			.slice(0, 3)
			.map((v) => Math.round(v).toString(16).padStart(2, "0"))
			.join("")}`;
	return { ratio: (a + 0.05) / (b + 0.05), fg: hex(fg), bg: hex(bg) };
}

/**
 * Dev-only attachment (#829, ADR 0003): once the element has painted, warns `[ca-ui]` once per component
 * and colour pair when its text reads under WCAG AA (4.5:1) on its background, as a theme override or a
 * `setTokens` value can make it. Nothing runs in a production build.
 */
export function devContrast(component: string) {
	return (el: HTMLElement) => {
		if (!DEV) return;
		const id = requestAnimationFrame(() => {
			// A loading placeholder hides its text on purpose.
			if (el.closest("[aria-busy='true'], [data-skeleton]")) return;
			const r = checkContrast(el);
			if (r && r.ratio < 4.5)
				devWarn(
					`contrast-${component}-${r.fg}-${r.bg}`,
					`<${component}> text ${r.fg} on ${r.bg}: contrast ${r.ratio.toFixed(2)}:1, under WCAG AA (4.5:1): check the theme's pair for it (codeatlas-ui theme check).`
				);
		});
		return () => cancelAnimationFrame(id);
	};
}
