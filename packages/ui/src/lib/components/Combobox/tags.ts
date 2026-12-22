// Combobox `createSeparators` (#2373): text typed or pasted with a separator becomes tags.

export interface TagCommit {
	/** What stays in the field: the unfinished tag, or the refused ones. */
	rest: string;
	/** Why the first refused tag was refused; `''` when none was. */
	why: string;
}

/**
 * Splits `text` on `separators` and hands each finished tag to `add`, which returns `null` when it took the tag
 * and the message to show when it did not. Typed text keeps its last part; pasted text (`all`) finishes it too.
 * `null` when there is no separator in `text`.
 */
export function commitTags(
	text: string,
	separators: readonly string[],
	all: boolean,
	add: (tag: string) => string | null
): TagCommit | null {
	let parts = [text];
	for (const separator of separators)
		if (separator) parts = parts.flatMap((part) => part.split(separator));
	if (parts.length === 1) return null;
	const tail = all ? "" : parts.pop()!.trimStart();
	const refused: string[] = [];
	let why = "";
	for (const tag of parts.map((part) => part.trim()).filter(Boolean)) {
		const answer = add(tag);
		if (answer === null) continue;
		refused.push(tag);
		why ||= answer;
	}
	return { rest: [...refused, ...(tail ? [tail] : [])].join(separators[0]), why };
}
