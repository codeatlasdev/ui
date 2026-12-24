import { isVariableUrl } from "../content/blocks.js";

// ─── What a design may put in a style or an address: checked values only ───────

const HEX = /^#[0-9a-f]{6}$/i;

/** `#rrggbb` in lower case, else `fallback`: nothing else is ever written into a `style`. */
export const color = (v: unknown, fallback: string) =>
	typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback;

const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

export const mix = (a: string, b: string, t: number) =>
	`#${channels(a)
		.map((c, i) =>
			Math.round(c + (channels(b)[i] - c) * t)
				.toString(16)
				.padStart(2, "0")
		)
		.join("")}`;

/** A whole number of pixels from `min` to `max`, given as a number or its digits; else `undefined`. */
export function px(v: unknown, min: number, max: number): number | undefined {
	const n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : -1;
	return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}

export const str = (v: unknown) => (typeof v === "string" ? v : "");
/** An absolute http(s) or `mailto:` address, else nothing: a client has no page to resolve a relative one against. */
export function href(v: unknown): string | undefined {
	const s = str(v).trim();
	if (isVariableUrl(s)) return s;
	try {
		const p = new URL(s).protocol;
		return p === "http:" || p === "https:" || p === "mailto:" ? s : undefined;
	} catch {
		return undefined;
	}
}
