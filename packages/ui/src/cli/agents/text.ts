/**
 * Pure text edits for the files `init --agents` shares with the user: a fenced block in a markdown, TOML or
 * `.gitignore` file, and a JSON file edited key by key. Neither replaces a file: a block is found by its markers and
 * only it is rewritten, JSON is parsed and only the keys we own are set.
 */

/** The markers of a managed block: `open` is the start of the first line, `close` the whole last line. */
export interface Fence {
	open: string;
	close: string;
}

export const MARKDOWN_FENCE: Fence = {
	open: "<!-- codeatlas-ui:agents:start",
	close: "<!-- codeatlas-ui:agents:end -->",
};
export const HASH_FENCE: Fence = { open: "# codeatlas-ui:start", close: "# codeatlas-ui:end" };

const block = (fence: Fence, startLine: string, body: string) =>
	`${startLine}\n${body.trim()}\n${fence.close}\n`;

/**
 * `src` with the block replaced by `body` (under `startLine`, which carries the version), or appended after a blank
 * line when it has none; the rest of the text is untouched. `null` (no file) gives the block alone.
 */
export function upsertBlock(
	src: string | null,
	fence: Fence,
	startLine: string,
	body: string
): string {
	const next = block(fence, startLine, body);
	if (src === null || !src.trim()) return next;
	const start = src.indexOf(fence.open);
	const end = start < 0 ? -1 : src.indexOf(fence.close, start);
	if (start >= 0 && end > start)
		return `${src.slice(0, start)}${next.trimEnd()}${src.slice(end + fence.close.length)}`;
	return `${src.trimEnd()}\n\n${next}`;
}

/** The first line of the block in `src` (the marker with its version), or null when there is none. */
export function blockStart(src: string | null, fence: Fence): string | null {
	const start = src?.indexOf(fence.open) ?? -1;
	if (!src || start < 0 || src.indexOf(fence.close, start) < 0) return null;
	return src.slice(start, src.indexOf("\n", start) < 0 ? undefined : src.indexOf("\n", start));
}

/** The lines inside the block in `src`, without its markers; empty when there is no block. */
export function blockLines(src: string | null, fence: Fence): string[] {
	const first = blockStart(src, fence);
	if (!src || first === null) return [];
	const from = src.indexOf(first) + first.length;
	return src.slice(from, src.indexOf(fence.close, from)).split("\n").filter(Boolean);
}

export type Json = Record<string, unknown>;

/** The indentation the file already uses (a tab, or the width of its first indented line), two spaces for a new one. */
function indentOf(src: string | null): string | number {
	const m = src?.match(/^([ \t]+)\S/m)?.[1];
	return m ? (m.startsWith("\t") ? "\t" : m.length) : 2;
}

/**
 * Parses `src` (nothing is `{}`), lets `edit` change the object and prints it back with the file's own indentation.
 * `edit` returns a reason to leave the file alone (a key of the user's is in the way). Returns the new text, or
 * `{ skip }` for that reason, or `{ manual }` when the file is not a JSON object (comments, a trailing comma): it is
 * never rewritten from a guess. A file that already holds the edit comes back byte for byte.
 */
export function editJson(
	src: string | null,
	edit: (obj: Json) => string | void
): { text: string } | { skip: string } | { manual: string } {
	let obj: Json;
	try {
		const parsed = src === null || !src.trim() ? {} : JSON.parse(src);
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
			return { manual: "not a JSON object" };
		obj = parsed;
	} catch (e) {
		return {
			manual: `not plain JSON (${(e as Error).message}); comments and trailing commas are not read`,
		};
	}
	const before = JSON.stringify(obj);
	const reason = edit(obj);
	if (reason) return { skip: reason };
	if (src !== null && JSON.stringify(obj) === before) return { text: src };
	return { text: `${JSON.stringify(obj, null, indentOf(src))}\n` };
}

/** `obj[key]` as an object, created when absent; a value of another kind is the user's and is reported, not replaced. */
export function child(obj: Json, key: string): Json | null {
	const value = obj[key] ?? {};
	if (!value || typeof value !== "object" || Array.isArray(value)) return null;
	obj[key] = value;
	return value as Json;
}
