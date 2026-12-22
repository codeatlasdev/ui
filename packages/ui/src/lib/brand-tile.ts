/** The app icon tile of a brand (`defineBrand({ tile })`) and the value checks the brand fields share. */

/** Margins and colors of the opaque app icons (apple-touch, 192, 512, maskable). */
export interface BrandTileInput {
	/** @default 0.14 */
	inset?: number;
	/** Maskable icons keep the mark in the central 80% (W3C safe zone). @default 0.2 */
	maskableInset?: number;
	/** Fill of the app icons (`#rgb` or `#rrggbb`). @default `canvas.light` */
	background?: string;
	/** Color of the letters on the tile. @default the light scheme's ink */
	ink?: string;
	/** Color of the bars on the tile. @default the light scheme's spark */
	spark?: string;
}

export interface BrandTile {
	inset: number;
	maskableInset: number;
	background?: `#${string}`;
	ink?: `#${string}`;
	spark?: `#${string}`;
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** `#rgb` or `#rrggbb` as lowercase `#rrggbb`; anything else throws, naming `where`. */
export function hex(value: unknown, where: string): `#${string}` {
	if (typeof value !== "string" || !HEX.test(value.trim()))
		throw new Error(
			`[codeatlasdev/ui] defineBrand: ${where} must be #rgb or #rrggbb, got ${JSON.stringify(value)}`
		);
	const v = value.trim().toLowerCase();
	return (v.length === 4 ? `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}` : v) as `#${string}`;
}

function fraction(v: number | undefined, fallback: number, where: string): number {
	const n = v ?? fallback;
	if (!(n >= 0 && n < 0.5))
		throw new Error(
			`[codeatlasdev/ui] defineBrand: ${where} must be at least 0 and under 0.5, got ${n}`
		);
	return n;
}

/** Validates `tile`. A color that is not set is left out, so the brand hashes as it did without it. */
export function brandTile(tile: BrandTileInput | undefined): BrandTile {
	const out: BrandTile = {
		inset: fraction(tile?.inset, 0.14, "tile.inset"),
		maskableInset: fraction(tile?.maskableInset, 0.2, "tile.maskableInset"),
	};
	for (const key of ["background", "ink", "spark"] as const)
		if (tile?.[key] !== undefined) out[key] = hex(tile[key], `tile.${key}`);
	return out;
}

/**
 * The colors of the app icons: the light scheme with the tile's on top. A `tinted` set (the dev server's)
 * keeps the tint on the mark, so it still looks different from the real one.
 */
export function tileColors<T extends { ink: string; spark: string; surface: string }>(
	light: T,
	tile: BrandTile | undefined,
	tinted: boolean
): T {
	return {
		...light,
		ink: (!tinted && tile?.ink) || light.ink,
		spark: (!tinted && tile?.spark) || light.spark,
		surface: tile?.background ?? light.surface,
	};
}
