/** Component tokens of the small inline controls: the Badge pill and the LocaleSwitcher trigger. */

import { type CssValue, put } from "./css-value.js";

/** The inline pill (`<Badge tone>`); the anchored count badge is not affected. */
export interface BadgeTokens {
	/** `'brand'` paints an anchored count with no `color` in the brand fill (`--ca-badge-count-brand`). @default follows `look` */
	countTone?: "neutral" | "brand";
	/** `--ca-badge-h`: minimum height, both sizes. @default 20px (`sm`), 24px (`md`) */
	height?: CssValue;
	/** `--ca-badge-padding-x`. @default `--ca-space-2-5` */
	paddingX?: CssValue;
	/** `--ca-badge-gap`: between the dot and the label. @default `--ca-space-1-5` */
	gap?: CssValue;
	/** `--ca-badge-weight`. @default `--ca-font-weight-medium` */
	weight?: CssValue;
	/** `--ca-badge-font-size`, both sizes. @default caption (`sm`), body2 (`md`) */
	fontSize?: CssValue;
	/** `--ca-badge-border`: a `border` shorthand. @default none */
	border?: CssValue;
}

export interface LocaleSwitcherTokens {
	/** `--ca-locale-height`: height of the trigger (the 44px touch area stays on a coarse pointer). @default `--ca-control-height` (`--ca-control-height-sm` with `size="sm"`) */
	height?: CssValue;
	/** `--ca-locale-font-weight`. @default `--ca-font-weight-medium` */
	weight?: CssValue;
	/** `--ca-locale-icon-size`: the leading icon, square. @default 16px */
	iconSize?: CssValue;
	/** `--ca-locale-chevron-size`: the trailing chevron, square. @default 14px */
	chevronSize?: CssValue;
	/** `--ca-locale-padding-x`. @default `--ca-space-2` */
	paddingX?: CssValue;
	/** `--ca-locale-gap`: between icon, name and chevron. @default `--ca-space-1-5` */
	gap?: CssValue;
}

export function compactTokens(
	out: Record<string, string>,
	c: { badge?: BadgeTokens; localeSwitcher?: LocaleSwitcherTokens }
): void {
	const b = c.badge;
	if (b) {
		if (b.countTone) out["--ca-badge-count-brand"] = b.countTone === "brand" ? "100%" : "0%";
		put(out, "--ca-badge-h", b.height);
		put(out, "--ca-badge-padding-x", b.paddingX);
		put(out, "--ca-badge-gap", b.gap);
		put(out, "--ca-badge-weight", b.weight);
		put(out, "--ca-badge-font-size", b.fontSize);
		put(out, "--ca-badge-border", b.border);
	}
	const l = c.localeSwitcher;
	if (l) {
		put(out, "--ca-locale-height", l.height);
		put(out, "--ca-locale-font-weight", l.weight);
		put(out, "--ca-locale-icon-size", l.iconSize);
		put(out, "--ca-locale-chevron-size", l.chevronSize);
		put(out, "--ca-locale-padding-x", l.paddingX);
		put(out, "--ca-locale-gap", l.gap);
	}
}
