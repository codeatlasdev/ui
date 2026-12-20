// The `input-font-size` rule of lint-tokens: iOS Safari zooms into a focused field whose text is under 16px,
// and does not zoom back. A field rule may not set a literal under 16px, nor read a type-scale token without
// the touch floor: every token is under 16px at a small enough root (body2 is 12.2px at a 15px root, #1840).

/** A rule that styles a text-entry control. */
const INPUT_SELECTOR =
	/(^|[\s,>+~(])(input|textarea|select)\b|\[contenteditable|-input\b|__input\b/;

/** Offset in `body` of each finding and its message; nothing when `selector` is not a field rule. */
export function inputFontFindings(
	selector: string,
	body: string
): { at: number; message: string }[] {
	if (!INPUT_SELECTOR.test(selector)) return [];
	const out: { at: number; message: string }[] = [];
	const px = /(^|[^-\w])font-size\s*:\s*([\d.]+)px/.exec(body);
	if (px && Number(px[2]) < 16 && !/max\(/.test(body.slice(px.index, px.index + 40)))
		out.push({
			at: px.index + px[1].length,
			message: `font-size ${px[2]}px on an input rule: iOS zooms on focus below 16px (use max(16px, ...) under coarse pointers)`,
		});
	const tk = /(^|[^-\w])font(?:-size)?\s*:([^;]*?)var\((--ca-font-size-[\w-]+)\)/.exec(body);
	if (tk && !/max\(\s*(var\(--ca-input-font-floor\)|16px)\s*,\s*$/.test(tk[2] ?? ""))
		out.push({
			at: tk.index + tk[1].length,
			message: `${tk[3]} on an input rule: iOS zooms on focus under 16px; use var(--ca-input-font-size) or max(var(--ca-input-font-floor), var(${tk[3]}))`,
		});
	return out;
}
