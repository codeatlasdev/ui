// A direction is a point of view: a colour story, a type pairing, a shape, a surface, depth and motion that belong
// together. Page and card are chosen apart, and the dark scheme has its own ground. Text and borders are derived here.
// The lightness limits come from the engine: it solves brand text, control edges and the focus ring against its own
// surfaces, not these, so a light ground stays above 0.9 and a dark one under 0.27 to keep them readable.

import { oklchHex } from "@codeatlasdev/ui/utils/color";
import { FONTS, stackOf } from "../fonts";
import { DEFAULT_STATE, type RoleColors, type StudioState, sanitizeState } from "../studio-state";

/** `"L C H"` in OKLCH. */
type Lch = string;
export type Shape = [radius: number, control: StudioState["controlRadius"]];

export interface Palette {
	brand: Lch;
	/** The brand of the dark scheme, when it is not the light one lifted. */
	brandDark?: Lch;
	page: Lch;
	card: Lch;
	night: Lch;
	nightCard: Lch;
	/** Text of each scheme as `"C H"`: a second ink colour. Unset: a tint of the page. */
	ink?: string;
	nightInk?: string;
	/** The other chart colours. */
	accents: Lch[];
}

export interface Direction {
	id: string;
	name: string;
	/** One line: how it feels and what it suits. */
	mood: string;
	/** Two in a row are never from the same one. */
	family: string;
	/** Prompt words (English and Portuguese, no accents), space separated. */
	words: string;
	/** `display body`, ids of `fonts.ts`. */
	type: string;
	palette: Palette;
	shapes: Shape[];
	density: StudioState["density"];
	set: Partial<StudioState>;
	/** How the preview's first screen is composed: where the headline number stands, and how the chart draws. */
	hero: "block" | "type" | "chart";
	chart: "bar" | "line" | "area";
}

const parse = (v: Lch) => v.split(" ").map(Number) as [number, number, number];

export const hex = (l: number, c: number, h: number): string =>
	oklchHex({ l, c, h: (h + 360) % 360 });
export const lchHex = (v: Lch): string => hex(...parse(v));

function ink(own: string | undefined, page: Lch, [text, secondary, hint]: number[]): RoleColors {
	const [, pc, ph] = parse(page);
	const [c, h] = own
		? (own.split(" ").map(Number) as [number, number])
		: [Math.min(0.045, Math.max(0.008, pc * 0.6)), ph];
	return {
		text: hex(text as number, c, h),
		textSecondary: hex(secondary as number, c * 0.8, h),
		textHint: hex(hint as number, c * 0.8, h),
	};
}

/** Quiet tone steps of the card: no theme draws a dark frame around things. */
function edges(card: Lch, step: 1 | -1, subtle: number): RoleColors {
	const [l, c, h] = parse(card);
	const tone = (k: number) => hex(l + step * k * subtle, c + 0.008, h);
	return { borderSubtle: tone(1), border: tone(1.9), borderStrong: tone(4) };
}

function lightRoles(p: Palette): RoleColors {
	const [l, c, h] = parse(p.page);
	const [sl, sc, sh] = parse(p.card);
	return {
		background: hex(l, c, h),
		sunken: hex(Math.max(Math.min(l, 0.905), Math.min(l, sl) - 0.02), c, h),
		surface: hex(sl, sc, sh),
		overlay: hex(Math.min(0.995, sl + 0.02), sc * 0.5, sh),
		...edges(p.card, -1, 0.055),
		textDisabled: hex(0.53, Math.min(c, 0.02), h),
		...ink(p.ink, p.page, [0.23, 0.4, 0.43]),
	};
}

function darkRoles(p: Palette): RoleColors {
	const [l, c, h] = parse(p.night);
	const [sl, sc, sh] = parse(p.nightCard);
	return {
		background: hex(l, c, h),
		sunken: hex(Math.max(0, l - 0.03), c, h),
		surface: hex(sl, sc, sh),
		overlay: hex(sl + 0.008, sc, sh),
		...edges(p.nightCard, 1, 0.075),
		textDisabled: hex(0.63, Math.min(c, 0.02), h),
		...ink(p.nightInk, p.night, [0.96, 0.85, 0.82]),
	};
}

/** The page colour of a direction, unique to it: how a theme is traced back. */
export const paperOf = (p: Palette): string => lchHex(p.page);

/** The authored accents, filled up to four with deeper and paler steps: a pie of five never borrows another theme's hue. */
function chartColours(brand: Lch, accents: Lch[]): string[] {
	const steps = [brand, ...accents].map((v, i) => {
		const [l, c, h] = parse(v);
		return hex(l > 0.62 ? l - 0.2 : l + 0.2, c * (i ? 0.7 : 0.55), h);
	});
	return [...accents.map(lchHex), ...steps].slice(0, 4);
}

export interface Variation {
	shape?: number;
	/** Small shifts of the brand, so two visits differ. */
	hue?: number;
	light?: number;
}

export function compose(d: Direction, v: Variation = {}): StudioState {
	const p = d.palette;
	const shift = (value: Lch) => {
		const [l, c, h] = parse(value);
		return hex(l + (v.light ?? 0), c, h + (v.hue ?? 0));
	};
	const [display, body] = d.type.split(" ").map((id) => {
		const f = FONTS.find((x) => x.id === id);
		if (!f) throw new Error(`unknown font ${id}`);
		return stackOf(f);
	});
	const [radius, controlRadius] = d.shapes[(v.shape ?? 0) % d.shapes.length] as Shape;
	return sanitizeState({
		...DEFAULT_STATE,
		brand: shift(p.brand),
		brandDark: p.brandDark && shift(p.brandDark),
		colors: { light: lightRoles(p), dark: darkRoles(p) },
		accents: chartColours(p.brand, p.accents),
		radius,
		controlRadius,
		density: d.density,
		fonts: { display, body, mono: stackOf(FONTS.find((f) => f.id === "jetbrains-mono") as never) },
		scheme: "light",
		...d.set,
	});
}
