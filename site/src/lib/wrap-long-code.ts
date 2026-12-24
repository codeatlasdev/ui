/** A code token longer than this may break anywhere in a table cell; a shorter one stays whole (site.css). */
export const LONG_CODE = 14;

/**
 * A token up to this long stays on one line in a sentence; a longer one may wrap (site.css). It has to fit a list item of
 * a 390 px phone with the text at 200%: at 20, a chip made 26 pages scroll sideways.
 */
export const SHORT_CHIP = 16;

const length = (html: string) => html.replace(/&[#\w]+;/g, " ").length;

/** The attribute of a `<code>` short enough to stay on one line. */
export const chipMark = (html: string): string => (length(html) <= SHORT_CHIP ? " data-short" : "");

/** Marks the long `<code>` tokens of a cell's HTML. */
export const wrapLongCode = (html: string): string =>
	html.replace(/<code([^>]*)>([^<]*)<\/code>/g, (whole, attrs: string, text: string) =>
		length(text) > LONG_CODE ? `<code${attrs} data-wrap>${text}</code>` : whole
	);
