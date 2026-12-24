// Checks on untrusted values (a share link, storage) before they reach the studio state.

import type { StudioState, TypeRoleEdit } from "./studio-state";

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (v: unknown): v is `#${string}` => typeof v === "string" && HEX.test(v);

export const isPlain = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null && !Array.isArray(v);

export const num = (v: unknown, lo: number, hi: number) =>
	typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
export const oneOf = (v: unknown, list: readonly string[]) =>
	typeof v === "string" && list.includes(v);
/** A value safe to print inside a CSS declaration or a string literal. */
export const safeText = (v: unknown, max = 200): v is string =>
	typeof v === "string" && v.length <= max && !/[;{}<>\\`]/.test(v);

export function typeRoles(v: unknown): StudioState["type"] {
	const out: StudioState["type"] = {};
	if (!isPlain(v)) return out;
	for (const role of ["title", "heading", "body", "label", "caption", "num"] as const) {
		const spec = v[role];
		if (!isPlain(spec)) continue;
		const e: TypeRoleEdit = {};
		if (safeText(spec.size, 16)) e.size = spec.size as string;
		if (num(spec.leading, 0.8, 3)) e.leading = spec.leading as number;
		if (safeText(spec.tracking, 16)) e.tracking = spec.tracking as string;
		if (num(spec.weight, 1, 1000)) e.weight = spec.weight as number;
		if (Object.keys(e).length) out[role] = e;
	}
	return out;
}

/** Up to seven `#rrggbb` chart accents, or nothing. */
export function accentList(v: unknown): string[] | undefined {
	const list = Array.isArray(v) ? v.filter(isHex).slice(0, 7) : [];
	return list.length ? list : undefined;
}
