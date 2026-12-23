import type { ComponentTokens } from "./components.js";
import { SIZES } from "./css-value.js";

type Nested = Record<string, unknown>;

/** `b` over `a`, merging nested plain objects (avatar `size.sm`) instead of replacing them. */
function mergeDeep(a: Nested, b: Nested): Nested {
	const out: Nested = { ...a, ...b };
	for (const k of Object.keys(b)) {
		const x = a[k];
		const y = b[k];
		if (x && y && typeof x === "object" && typeof y === "object")
			out[k] = mergeDeep(x as Nested, y as Nested);
	}
	return out;
}

/** Deep merge of two `components` blocks: `b` wins per token, blocks and sizes are merged, not replaced. */
export function mergeComponents(
	a: ComponentTokens | undefined,
	b: ComponentTokens | undefined
): ComponentTokens | undefined {
	if (!a || !b) return a ?? b;
	const out: Record<string, Record<string, unknown>> = {};
	for (const key of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof ComponentTokens>) {
		const x = a[key] as Record<string, unknown> | undefined;
		const y = b[key] as Record<string, unknown> | undefined;
		const merged: Record<string, unknown> = { ...x, ...y };
		for (const nested of [...SIZES, "size"])
			if (
				x?.[nested] &&
				y?.[nested] &&
				typeof x[nested] === "object" &&
				typeof y[nested] === "object"
			)
				merged[nested] = mergeDeep(x[nested] as Nested, y[nested] as Nested);
		out[key] = merged;
	}
	return out as ComponentTokens;
}
