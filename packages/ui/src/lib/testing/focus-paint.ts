/**
 * Whether what an element paints shows focus, judged on its computed style. Pure: `focusFindings` (audit-focus.ts)
 * calls it on measured stops, so it is tested without a browser.
 */

/** What an element paints that can show focus: its outline and its box-shadow. */
export interface FocusIndicator {
	outlineWidth: number;
	outlineStyle: string;
	boxShadow: string;
}

/**
 * A computed `box-shadow` paints something: one layer with a colour that is not fully transparent and some
 * extent. The start of a ring transition reads `oklab(0 0 0 / 0) 0px 0px 0px 0px`, which is not a ring (#1860).
 */
function paintsShadow(css: string): boolean {
	// Each computed layer is `<colour> <x> <y> <blur> <spread>`; a non-zero digit in the lengths is some extent.
	return css.split(/,(?![^(]*\))/).some((layer) => {
		const [, color = "", lengths = ""] = /^\s*([\w-]+\([^)]*\)|\S+)(.*)$/.exec(layer) ?? [];
		return (
			!/^transparent$|^rgba\(.*,\s*0(\.0+)?\)$|\/\s*0(\.0+)?%?\)$/.test(color) &&
			/[1-9]/.test(lengths)
		);
	});
}

/** An outline that is drawn, or a box-shadow that paints something. */
export function showsFocus(i: FocusIndicator): boolean {
	return (i.outlineStyle !== "none" && i.outlineWidth > 0) || paintsShadow(i.boxShadow);
}
