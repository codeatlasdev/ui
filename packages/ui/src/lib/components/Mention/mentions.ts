/** A suggestion chosen in a `MentionField`, at `value.slice(start, end)`. */
export interface Mention {
	id: string | number;
	label: string;
	/** The character that opened the list (`@`, `#`, `{{`). */
	trigger: string;
	start: number;
	end: number;
}

/**
 * The mentions after `before` became `after`: one before the edit stays, one after it moves with it, one the edit
 * touches is dropped. The edit is the middle that differs between the common start and the common end.
 */
export function shiftMentions(
	before: string,
	after: string,
	mentions: readonly Mention[]
): Mention[] {
	const max = Math.min(before.length, after.length);
	let head = 0;
	while (head < max && before[head] === after[head]) head++;
	let tail = 0;
	while (tail < max - head && before[before.length - 1 - tail] === after[after.length - 1 - tail])
		tail++;
	const end = before.length - tail;
	const by = after.length - before.length;
	const out: Mention[] = [];
	for (const m of mentions) {
		// The shared start and end can overlap when the same characters repeat: the text must still match.
		const at = m.end <= head ? m.start : m.start >= end ? m.start + by : -1;
		if (at >= 0 && after.slice(at, at + m.end - m.start) === before.slice(m.start, m.end))
			out.push({ ...m, start: at, end: at + m.end - m.start });
	}
	return out;
}
