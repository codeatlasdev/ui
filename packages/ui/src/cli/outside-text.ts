// Text somebody else wrote (a page, its console, an issue title) on its way to a reader that may be an agent:
// one line, no control or invisible characters, so it cannot pose as something the tool said.

const HIDDEN = /[\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g;
const escapeHidden = (s: string) =>
	s.replace(HIDDEN, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

/** `text` as a quoted string: for a whole value that is data. */
export const quoted = (text: string): string => escapeHidden(JSON.stringify(text));

/** `text` on one line, its quotes and backslashes as written: for a selector or a message inside a sentence. */
export const oneLine = (text: string): string =>
	quoted(text)
		.slice(1, -1)
		.replace(/\\(["\\])/g, "$1");
