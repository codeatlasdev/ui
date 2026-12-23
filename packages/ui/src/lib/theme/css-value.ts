/** A CSS value: a length, number or `var(--ca-*)` reference. Numbers are unitless (weights, line-heights). */
export type CssValue = string | number;

/** Writes `name: v` into `out` when the theme sets `v`: a theme that sets nothing emits no CSS. */
export function put(out: Record<string, string>, name: string, v: CssValue | undefined): void {
	if (v !== undefined) out[name] = String(v);
}

/** The sizes a component token can be set for. */
export const SIZES = ["sm", "md", "lg"] as const;
