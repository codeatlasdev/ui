// The field family of the theme's component tokens: `components.field` (every field) and the per-field keys
// (`textField`, `textArea`, `select`, `combobox`, `numberField`), and how they become custom properties.
import { type CssValue, put } from "./css-value.js";

/** How a field is drawn, independent of the surface style: the whole outline, a tinted fill or one line. Absent: the style's own field. */
export type FieldVariant = "outlined" | "filled" | "underline";

export interface FieldTokens {
	/** `--ca-<prefix>-gap`: space between label, box and hint. @default `--ca-space-1-5` */
	gap?: CssValue;
	/** `--ca-<prefix>-label-line-height` (`--ca-field-label-leading` on `components.field`). @default `--ca-line-height-snug` */
	labelLeading?: CssValue;
	/** `--ca-<prefix>-label-tracking`. @default inherited */
	labelTracking?: CssValue;
	/** `--ca-<prefix>-hint-leading`: line-height of the hint and error text. @default `--ca-line-height-snug` */
	hintLeading?: CssValue;
	/** `--ca-<prefix>-hint-tracking`. @default inherited */
	hintTracking?: CssValue;
	/** `--ca-<prefix>-letter-spacing` (`--ca-input-letter-spacing` on `components.field`): the text typed in the control. @default `normal` */
	letterSpacing?: CssValue;
	/** `--ca-<prefix>-line-height` (`--ca-input-line-height` on `components.field`): the text typed in the control. @default 1 */
	lineHeight?: CssValue;
}

/** `components.field`: the shared field tokens plus the shape of every field. */
export interface FieldThemeTokens extends FieldTokens {
	/** `--ca-control-height`: height of every field and button; never under 44px on a coarse pointer. @default 36px */
	height?: CssValue;
	/** `--ca-radius-control`: corner of every field and button. @default `--ca-radius-md` (a field's `underline` variant squares only the field) */
	radius?: CssValue;
	/** `--ca-field-border-width`: border of every field. @default `--ca-border-width` */
	borderWidth?: CssValue;
	/**
	 * `--ca-input-font-size`: the text typed in every field, e.g. `"13px"` for a desktop app whose UI text is 13px. A
	 * coarse pointer still raises it to 16px (iOS zooms into a field under 16px). @default `--ca-font-size-body2`
	 */
	fontSize?: CssValue;
	/** `--ca-input-font-size-sm`: the same for `size="sm"` fields, floored the same way. @default `--ca-font-size-caption` */
	fontSizeSm?: CssValue;
	/** Look of every field (`data-ca-field` on `<html>`); a field's own `variant` prop wins. @default the surface style's own field */
	variant?: FieldVariant;
}

export interface TextFieldTokens extends FieldTokens {
	/** `--ca-tf-reveal-size`: the password reveal button, square. @default `--ca-space-7` */
	revealSize?: CssValue;
	/** `--ca-tf-reveal-radius`. @default `--ca-radius-sm` */
	revealRadius?: CssValue;
	/** `--ca-tf-reveal-icon-size`: the eye icon. @default 16px (14px for `size="sm"`) */
	revealIconSize?: CssValue;
	/** `--ca-tf-error-ring`: a `box-shadow` for a field in error; `none` leaves the state to the border colour. @default a firm lower edge in the error colour */
	errorRing?: CssValue;
}

export interface TextAreaTokens extends FieldTokens {
	/** `--ca-ta-min-height`: the height of the visible box, border included. @default rows-based */
	minHeight?: CssValue;
}

/**
 * One field family. `--ca-field-*` is the shared layer; the text typed in the control keeps its
 * historical `--ca-input-*` names there, and `--ca-<prefix>-*` everywhere else.
 */
function fieldTokens(out: Record<string, string>, prefix: string, f: FieldTokens): void {
	const shared = prefix === "--ca-field";
	put(out, `${prefix}-gap`, f.gap);
	put(out, `${prefix}-${shared ? "label-leading" : "label-line-height"}`, f.labelLeading);
	put(out, `${prefix}-label-tracking`, f.labelTracking);
	put(out, `${prefix}-hint-leading`, f.hintLeading);
	put(out, `${prefix}-hint-tracking`, f.hintTracking);
	put(out, shared ? "--ca-input-letter-spacing" : `${prefix}-letter-spacing`, f.letterSpacing);
	put(out, shared ? "--ca-input-line-height" : `${prefix}-line-height`, f.lineHeight);
}

/** The field keys of `ThemeOptions.components` → custom properties. Only what is set. */
export function fieldThemeTokens(
	out: Record<string, string>,
	c: {
		field?: FieldThemeTokens;
		textField?: TextFieldTokens;
		textArea?: TextAreaTokens;
		select?: FieldTokens;
		combobox?: FieldTokens;
		numberField?: FieldTokens;
	}
): void {
	for (const [prefix, f] of [
		["--ca-field", c.field],
		["--ca-tf", c.textField],
		["--ca-ta", c.textArea],
		["--ca-sel", c.select],
		["--ca-cb", c.combobox],
		["--ca-nf", c.numberField],
	] as const)
		if (f) fieldTokens(out, prefix, f);
	const fd = c.field;
	if (fd) {
		// Floored under a coarse pointer: this block is unlayered, so it beats the touch rule of tokens.css (#2399).
		if (fd.height !== undefined) {
			out["--ca-field-height"] = String(fd.height);
			out["--ca-control-height"] = "max(var(--ca-field-height), var(--_touch-floor, 0px))";
		}
		put(out, "--ca-radius-control", fd.radius);
		put(out, "--ca-field-border-width", fd.borderWidth);
		// Floored like the defaults in tokens.css: a theme size never lets iOS zoom into a field (#1903).
		if (fd.fontSize !== undefined)
			out["--ca-input-font-size"] = `max(var(--ca-input-font-floor), ${fd.fontSize})`;
		if (fd.fontSizeSm !== undefined)
			out["--ca-input-font-size-sm"] = `max(var(--ca-input-font-floor), ${fd.fontSizeSm})`;
	}
	const tf = c.textField;
	if (tf) {
		put(out, "--ca-tf-reveal-size", tf.revealSize);
		put(out, "--ca-tf-reveal-radius", tf.revealRadius);
		put(out, "--ca-tf-reveal-icon-size", tf.revealIconSize);
		put(out, "--ca-tf-error-ring", tf.errorRing);
	}
	put(out, "--ca-ta-min-height", c.textArea?.minHeight);
}
