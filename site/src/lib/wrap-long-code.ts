/** A code token longer than this may break anywhere in a table cell; a shorter one stays whole (site.css). */
export const LONG_CODE = 14;

/** Marks the long `<code>` tokens of a cell's HTML. */
export const wrapLongCode = (html: string): string =>
	html.replace(/<code>([^<]*)<\/code>/g, (whole, text: string) =>
		text.replace(/&[#\w]+;/g, " ").length > LONG_CODE ? `<code data-wrap>${text}</code>` : whole
	);
