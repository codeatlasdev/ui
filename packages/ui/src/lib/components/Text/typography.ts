// What `Text` and `Heading` share: colour by meaning, truncation and clamp, so typography needs no CSS (#2483).

export type TextTone =
	| "default"
	| "muted"
	| "hint"
	| "brand"
	| "success"
	| "warning"
	| "danger"
	| "info";

export interface TypographyProps {
	/** Colour by meaning, AA in light and dark. Pair a status with a word, a sign or an icon. Unset: inherited. */
	tone?: TextTone;
	/** `1` cuts with an ellipsis; `2` or more clamps to that many lines. The whole text stays in the accessible name. */
	lines?: number;
	/** Digits of one width, so amounts line up and do not move. */
	numeric?: boolean;
	align?: "start" | "center" | "end";
}

export function typography(
	{ tone, lines, numeric, align }: TypographyProps,
	style: string | null | undefined
) {
	return {
		"data-tone": tone,
		"data-lines": lines ? (lines > 1 ? "many" : "one") : undefined,
		"data-numeric": numeric ? "" : undefined,
		"data-align": align,
		style: lines && lines > 1 ? `--ca-x-lines:${lines};${style ?? ""}` : (style ?? undefined),
	};
}
