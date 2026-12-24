/**
 * `text` without the run of characters `drop` matches at its end. A `[…]+$` pattern walks every inner run
 * again from each of its characters.
 */
export function trimEndRun(text: string, drop: RegExp): string {
	let end = text.length;
	while (end > 0 && drop.test(text[end - 1])) end--;
	return text.slice(0, end);
}
