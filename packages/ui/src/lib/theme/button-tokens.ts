// The `button` and `iconButton` keys of `ThemeOptions.components`.

import type { ComponentTokens } from "./components.js";
import { type CssValue, put, SIZES } from "./css-value.js";
import type { ButtonToneTokens } from "./tone-tokens.js";

/** Typography and box tokens of one Button size. */
export interface ButtonSizeTokens {
	/** `--ca-btn-<size>-height`. */
	height?: CssValue;
	/** `--ca-btn-<size>-padding-x`. */
	paddingX?: CssValue;
	/** `--ca-btn-<size>-font-size`. */
	fontSize?: CssValue;
	/** `--ca-btn-<size>-font-weight`. */
	weight?: CssValue;
	/** `--ca-btn-<size>-letter-spacing`. */
	tracking?: CssValue;
	/** `--ca-btn-<size>-gap`: space between the icon or trailing slot and the label, this size only (#697). */
	gap?: CssValue;
}

export interface ButtonTokens extends ButtonSizeTokens, ButtonToneTokens {
	/** `--ca-btn-font-weight`, every size. @default 500 */
	weight?: CssValue;
	/** `--ca-btn-letter-spacing`, every size. @default the label tracking */
	tracking?: CssValue;
	/** `--ca-btn-line-height` (unitless or length). @default inherited */
	leading?: CssValue;
	/** `--ca-btn-gap` between icon and label. @default `--ca-space-1-5` */
	gap?: CssValue;
	/** `--ca-btn-ghost-border-width`: `0px` makes a ghost button as wide as a text button. @default `--ca-border-width` */
	ghostBorderWidth?: CssValue;
	/** `--ca-btn-disabled-bg`: background of a disabled button. @default `--ca-action-disabled-bg` */
	disabledBg?: CssValue;
	/** `--ca-btn-touch-height`: the `pointer: coarse` minimum height. @default 44px */
	touchHeight?: CssValue;
	sm?: ButtonSizeTokens;
	md?: ButtonSizeTokens;
	lg?: ButtonSizeTokens;
}

export interface IconButtonTokens {
	/** `--ca-icon-btn-font-weight`. @default inherited */
	weight?: CssValue;
	/** `--ca-icon-btn-size-<size>`: width and height. @default 32px / 40px / 48px */
	size?: { sm?: CssValue; md?: CssValue; lg?: CssValue };
	/** `--ca-icon-btn-touch-size`: the `pointer: coarse` minimum side. @default 44px */
	touchSize?: CssValue;
	/** `--ca-icon-btn-letter-spacing`. @default inherited */
	tracking?: CssValue;
}

function buttonSize(out: Record<string, string>, prefix: string, t: ButtonSizeTokens): void {
	put(out, `${prefix}-height`, t.height);
	put(out, `${prefix}-padding-x`, t.paddingX);
	put(out, `${prefix}-font-size`, t.fontSize);
	put(out, `${prefix}-font-weight`, t.weight);
	put(out, `${prefix}-letter-spacing`, t.tracking);
	put(out, `${prefix}-gap`, t.gap);
}

/** `components.button` and `components.iconButton` to their custom properties. Only what is set. */
export function buttonTokens(out: Record<string, string>, c: ComponentTokens): void {
	const b = c.button;
	if (b) {
		put(out, "--ca-btn-font-weight", b.weight);
		put(out, "--ca-btn-letter-spacing", b.tracking);
		put(out, "--ca-btn-line-height", b.leading);
		put(out, "--ca-btn-gap", b.gap);
		put(out, "--ca-btn-ghost-border-width", b.ghostBorderWidth);
		put(out, "--ca-btn-disabled-bg", b.disabledBg);
		put(out, "--ca-btn-touch-height", b.touchHeight);
		for (const s of SIZES) if (b[s]) buttonSize(out, `--ca-btn-${s}`, b[s]);
	}
	const i = c.iconButton;
	if (i) {
		put(out, "--ca-icon-btn-font-weight", i.weight);
		put(out, "--ca-icon-btn-touch-size", i.touchSize);
		put(out, "--ca-icon-btn-letter-spacing", i.tracking);
		for (const s of SIZES) put(out, `--ca-icon-btn-size-${s}`, i.size?.[s]);
	}
}
