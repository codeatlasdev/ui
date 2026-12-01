/**
 * The brand as data (`@codeatlasdev/ui/brand`): glyphs with a role and an order, the colors of the
 * canvas in both schemes and the tile of the app icon. One `defineBrand` call feeds `caBrandPlugin`
 * (favicon, PWA icons, splash images), `BrandMark` and `PrintMark` (inline SVG that animates by
 * role), so the geometry exists in one place and `checkBrandParity` tells when a hand-made copy
 * drifted.
 *
 * Pure: no Node, no DOM. A Vite config and a component import the same file.
 */

export type BrandGlyphRole = "letter" | "bar";

/** Which brand color a glyph is filled with: `ink` is the outline color, `spark` the accent. */
export type BrandGlyphTone = "ink" | "spark";

export interface BrandGlyphInput {
	/** SVG path data, in the coordinates of `mark.viewBox`. */
	d: string;
	/** `letter` glyphs scan and breathe; `bar` glyphs print (`BrandMark`, `PrintMark`). */
	role: BrandGlyphRole;
	/** Position among the glyphs of the same role, from 0: the animation staggers by it. Unique per role. */
	order: number;
	/** `evenodd` for a letter with a hole (the A of a counter). Omitted: the SVG default. */
	fillRule?: "evenodd" | "nonzero";
	/** @default "ink" for a letter, "spark" for a bar */
	tone?: BrandGlyphTone;
}

export interface BrandGlyph extends BrandGlyphInput {
	tone: BrandGlyphTone;
}

export interface BrandColorOverride {
	ink?: string;
	spark?: string;
}

export interface BrandInput {
	/** Brand name; the default `name` of the generated web app manifest. */
	name: string;
	mark: {
		/** `"minX minY width height"`. */
		viewBox: string;
		glyphs: readonly BrandGlyphInput[];
	};
	/**
	 * Literal colors of the mark per scheme (`#rgb` or `#rrggbb`). Without it the mark follows the
	 * theme: `ink` is `--ca-text-primary`, `spark` is `--ca-brand-main`.
	 */
	colors?: { light?: BrandColorOverride; dark?: BrandColorOverride };
	/**
	 * Page background in each scheme: the browser chrome (`theme-color`), the splash background, the
	 * manifest colors and the fill of the icons. Pass it as `defineTheme({ canvas: brand.canvas })` too.
	 */
	canvas: { light: string; dark: string };
	/** Margin around the mark in the app icons, as a fraction of the side. */
	tile?: {
		/** @default 0.14 */
		inset?: number;
		/** Maskable icons keep the mark in the central 80% (W3C safe zone). @default 0.2 */
		maskableInset?: number;
	};
}

export interface BrandDefinition {
	name: string;
	mark: { viewBox: string; glyphs: readonly BrandGlyph[] };
	colors: { light: BrandColorOverride; dark: BrandColorOverride };
	canvas: { light: `#${string}`; dark: `#${string}` };
	tile: { inset: number; maskableInset: number };
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const PATH_DATA = /^[MmLlHhVvCcSsQqTtAaZz0-9eE+\-.,\s]+$/;

function hex(value: unknown, where: string): `#${string}` {
	if (typeof value !== "string" || !HEX.test(value.trim()))
		throw new Error(
			`[codeatlasdev/ui] defineBrand: ${where} must be #rgb or #rrggbb, got ${JSON.stringify(value)}`
		);
	const v = value.trim().toLowerCase();
	return (v.length === 4 ? `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}` : v) as `#${string}`;
}

function override(c: BrandColorOverride | undefined, where: string): BrandColorOverride {
	const out: BrandColorOverride = {};
	if (c?.ink !== undefined) out.ink = hex(c.ink, `${where}.ink`);
	if (c?.spark !== undefined) out.spark = hex(c.spark, `${where}.spark`);
	return out;
}

function fraction(v: number | undefined, fallback: number, where: string): number {
	const n = v ?? fallback;
	if (!(n >= 0 && n < 0.5))
		throw new Error(
			`[codeatlasdev/ui] defineBrand: ${where} must be at least 0 and under 0.5, got ${n}`
		);
	return n;
}

/** Validates the input and returns the brand every consumer reads. Throws, naming the field, on the first problem. */
export function defineBrand(input: BrandInput): BrandDefinition {
	if (!input.name?.trim()) throw new Error("[codeatlasdev/ui] defineBrand: name is required");
	const box = input.mark.viewBox
		.trim()
		.split(/[\s,]+/)
		.map(Number);
	if (box.length !== 4 || box.some((n) => !Number.isFinite(n)) || !(box[2] > 0 && box[3] > 0))
		throw new Error(
			`[codeatlasdev/ui] defineBrand: mark.viewBox must be "minX minY width height" with a positive size, got "${input.mark.viewBox}"`
		);
	if (input.mark.glyphs.length === 0)
		throw new Error("[codeatlasdev/ui] defineBrand: mark.glyphs needs at least one glyph");
	const seen = new Set<string>();
	const glyphs = input.mark.glyphs.map((g, i): BrandGlyph => {
		const at = `mark.glyphs[${i}]`;
		if (g.role !== "letter" && g.role !== "bar")
			throw new Error(
				`[codeatlasdev/ui] defineBrand: ${at}.role must be "letter" or "bar", got ${JSON.stringify(g.role)}`
			);
		if (!Number.isInteger(g.order) || g.order < 0)
			throw new Error(
				`[codeatlasdev/ui] defineBrand: ${at}.order must be an integer from 0, got ${g.order}`
			);
		const key = `${g.role}:${g.order}`;
		if (seen.has(key))
			throw new Error(
				`[codeatlasdev/ui] defineBrand: ${at} repeats order ${g.order} of role "${g.role}"`
			);
		seen.add(key);
		if (typeof g.d !== "string" || !PATH_DATA.test(g.d.trim()))
			throw new Error(`[codeatlasdev/ui] defineBrand: ${at}.d must be SVG path data`);
		const tone = g.tone ?? (g.role === "letter" ? "ink" : "spark");
		return {
			d: g.d.trim(),
			role: g.role,
			order: g.order,
			...(g.fillRule && { fillRule: g.fillRule }),
			tone,
		};
	});
	return {
		name: input.name.trim(),
		mark: { viewBox: box.join(" "), glyphs },
		colors: {
			light: override(input.colors?.light, "colors.light"),
			dark: override(input.colors?.dark, "colors.dark"),
		},
		canvas: {
			light: hex(input.canvas.light, "canvas.light"),
			dark: hex(input.canvas.dark, "canvas.dark"),
		},
		tile: {
			inset: fraction(input.tile?.inset, 0.14, "tile.inset"),
			maskableInset: fraction(input.tile?.maskableInset, 0.2, "tile.maskableInset"),
		},
	};
}

/** A glyph with its position among the glyphs of its role (0-based, by `order`), what the animation staggers by. */
export interface RankedGlyph extends BrandGlyph {
	rank: number;
	/** The last glyph of its role: the letter `scanning` dims, the bar `printing` ends on. */
	last: boolean;
}

/** The glyphs in declaration order, each with its `rank` and `last` within its role. */
export function rankGlyphs(brand: BrandDefinition): RankedGlyph[] {
	const byRole = (role: BrandGlyphRole) =>
		brand.mark.glyphs.filter((g) => g.role === role).sort((a, b) => a.order - b.order);
	const rank = new Map<BrandGlyph, number>();
	const lastOf = new Set<BrandGlyph>();
	for (const role of ["letter", "bar"] as const) {
		const list = byRole(role);
		for (const [i, g] of list.entries()) rank.set(g, i);
		const tail = list.at(-1);
		if (tail) lastOf.add(tail);
	}
	return brand.mark.glyphs.map((g) => ({ ...g, rank: rank.get(g) ?? 0, last: lastOf.has(g) }));
}

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * The mark as an SVG string with the `{{ink}}` / `{{spark}}` placeholders `renderMark` fills: one
 * `<path>` per glyph, with `data-role` and `data-order`, and the declared `d` and `fill-rule` untouched.
 */
export function brandMarkSvg(brand: BrandDefinition): string {
	const paths = brand.mark.glyphs
		.map(
			(g) =>
				`<path data-role="${g.role}" data-order="${g.order}" fill="{{${g.tone}}}"${g.fillRule ? ` fill-rule="${g.fillRule}"` : ""} d="${attr(g.d)}"/>`
		)
		.join("");
	return `<svg viewBox="${brand.mark.viewBox}">${paths}</svg>`;
}

/**
 * What differs between the declared glyphs and the `<path>` elements of an SVG (a generated icon,
 * or an app's own copy of the logo): one sentence per problem, empty when the geometry matches.
 * Paths are compared in order, on `d` and `fill-rule`.
 */
export function checkBrandParity(brand: BrandDefinition, svg: string): string[] {
	const paths = [...svg.matchAll(/<path\b[^>]*>/g)].map((m) => m[0]);
	const read = (tag: string, name: string) =>
		tag
			.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1]
			?.replaceAll("&quot;", '"')
			.replaceAll("&lt;", "<")
			.replaceAll("&amp;", "&");
	const out: string[] = [];
	const glyphs = brand.mark.glyphs;
	for (let i = 0; i < Math.max(glyphs.length, paths.length); i++) {
		const g = glyphs[i];
		const p = paths[i];
		if (!g) out.push(`path ${i} is not declared`);
		else if (!p) out.push(`glyph ${i} (${g.role} ${g.order}) is missing`);
		else {
			if (read(p, "d")?.trim() !== g.d) out.push(`glyph ${i} (${g.role} ${g.order}): d differs`);
			const rule = read(p, "fill-rule");
			if ((rule ?? undefined) !== g.fillRule)
				out.push(
					`glyph ${i} (${g.role} ${g.order}): fill-rule is ${rule ?? "unset"}, declared ${g.fillRule ?? "unset"}`
				);
		}
	}
	return out;
}
