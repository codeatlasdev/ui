// ─── Token → RGBA for map consumers (deck.gl, MapLibre paint) ────────────────
// The resolver lives in `tokens/rgba.ts` (`tokenRgba`, also exported from `@codeatlasdev/ui/tokens`);
// the map entry keeps its original names.

import { type Rgba, tokenRgba } from "../tokens/rgba.js";

export type { Rgba };

/**
 * A design token (`--ca-brand-main`) or any CSS color (`#f59e0b`, `oklch(...)`, `color-mix(...)`) as
 * `[r, g, b, a]`, `a` in 0-1: `deckColor` turns it into a deck.gl colour, `rgbaCss` into a paint one. `alpha` (0-1) multiplies the color's own
 * alpha. An unset token is transparent black. Server-side it returns transparent black too.
 */
export function tokenColor(token: string, alpha = 1): Rgba {
	return tokenRgba(token, alpha);
}

/** `[r, g, b, a]` as a CSS `rgba()` string, for MapLibre/Mapbox paint properties. */
export function rgbaCss([r, g, b, a]: Rgba): string {
	return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * A theme colour (`mapColors().brand`, `tokenColor(...)`) for a deck.gl layer. deck.gl reads alpha as 0-255: with the
 * 0-1 of the tokens an opaque colour is drawn at 1/255 and the layer is invisible.
 * @example `getFillColor: deckColor(mapColors().brand)`
 */
export const deckColor = ([r, g, b, a]: Rgba): Rgba => [r, g, b, Math.round(a * 255)];
