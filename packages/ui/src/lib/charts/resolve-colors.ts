// ─── var() in chart colours (#2327) ─────────────────────────────────────────────────────────────────
// Canvas cannot parse `var()`: it keeps the previous fill and `addColorStop` throws. Every colour of an
// option is resolved here, against the chart's own element, right before `setOption`.
import { canvasColor } from "./palette.js";

/** Innermost first: the fallback may hold another `var()` or one level of parentheses. */
const VAR = /var\(\s*(--[^\s,)]+)\s*(?:,((?:[^()]|\((?:[^()]|\([^()]*\))*\))*))?\)/g;

/** `color` as the canvas paints it on `el` (the page when null); `""` when a `var()` has no value. */
export function resolveColor(color: string, el: Element | null): string {
	if (!color.includes("var(") || typeof document === "undefined") return color;
	const style = getComputedStyle(el ?? document.documentElement);
	let out = color;
	// A bound, not a loop until clean: two tokens that name each other never settle.
	for (let depth = 0; depth < 8 && out.includes("var("); depth++) {
		let missing = false;
		out = out.replace(VAR, (_, name: string, fallback: string | undefined) => {
			const value = style.getPropertyValue(name).trim() || fallback?.trim();
			missing ||= !value;
			return value ?? "";
		});
		if (missing) return "";
	}
	return out.includes("var(") ? "" : canvasColor(out.trim());
}

/**
 * `node` with every `var()` under a `…color…` key resolved; the same object when there is none. A colour
 * that has no value becomes `undefined`, so the series takes its palette colour.
 */
export function resolveColors<T>(node: T, el: Element | null, inColor = false): T {
	if (typeof node === "string")
		return (inColor && node.includes("var(") ? resolveColor(node, el) || undefined : node) as T;
	if (!node || typeof node !== "object") return node;
	let out: Record<string, unknown> | undefined;
	for (const key in node) {
		const value = (node as Record<string, unknown>)[key];
		const next = resolveColors(value, el, inColor || /color/i.test(key));
		if (next === value) continue;
		out ??= (Array.isArray(node) ? [...node] : { ...node }) as Record<string, unknown>;
		out[key] = next;
	}
	return (out ?? node) as T;
}
