// Text somebody else wrote (a page, its console, an issue title) on its way to a reader that may be an agent:
// one line, no control or invisible characters, so it cannot pose as something the tool said.

/** Controls, everything that draws nothing (zero width, direction marks) and the invisible copy of ASCII. */
const HIDDEN = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u{e0000}-\u{e0fff}]/gu;
const escapeHidden = (s: string) =>
	s.replace(HIDDEN, (c) => {
		const hex = (c.codePointAt(0) ?? 0).toString(16);
		return hex.length > 4 ? `\\u{${hex}}` : `\\u${hex.padStart(4, "0")}`;
	});

/** `text` as a quoted string: for a whole value that is data. */
export const quoted = (text: string): string => escapeHidden(JSON.stringify(text));

/** `text` on one line, its quotes and backslashes as written: for a selector or a message inside a sentence. */
export const oneLine = (text: string): string =>
	quoted(text)
		.slice(1, -1)
		.replace(/\\(["\\])/g, "$1");
