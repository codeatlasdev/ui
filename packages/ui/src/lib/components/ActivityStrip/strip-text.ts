/** What `ActivityStrip` says: a column's value text and the summary of the whole strip. */
import type { ActivityStripItem } from "./types.js";

export interface StripWords {
	total(name: string, value: string): string;
	peak(label: string, value: string): string;
	target(value: string): string;
	future: string;
}

export interface StripNames {
	a: string;
	b: string;
	write(value: number): string;
	words: StripWords;
}

export function columnText(d: ActivityStripItem, marks: string[], n: StripNames): string {
	// A side with nothing on it is left out; a column with nothing at all still says so.
	const parts: string[] = [];
	if (d.future) parts.push(n.words.future);
	else {
		if (d.a > 0) parts.push(`${n.a} ${n.write(d.a)}`);
		if (d.b && d.b > 0) parts.push(`${n.b} ${n.write(d.b)}`);
		if (!parts.length) parts.push(`${n.a} ${n.write(0)}`);
	}
	if (d.target !== undefined) parts.push(n.words.target(n.write(d.target)));
	return `${d.label}: ${parts.join(", ")}${marks.length ? ` (${marks.join(", ")})` : ""}`;
}

/** The totals of what already happened; `b` only for a strip with a second side. */
export function stripTotals(data: ActivityStripItem[]): { a: number; b?: number } {
	const past = data.filter((d) => !d.future);
	const sum = (pick: (d: ActivityStripItem) => number) => past.reduce((t, d) => t + pick(d), 0);
	const a = sum((d) => d.a);
	return data.some((d) => d.b !== undefined) ? { a, b: sum((d) => d.b ?? 0) } : { a };
}

export function stripSummary(data: ActivityStripItem[], n: StripNames): string {
	const past = data.filter((d) => !d.future);
	const { a, b } = stripTotals(data);
	const lines = [n.words.total(n.a, n.write(a))];
	if (b !== undefined) lines.push(n.words.total(n.b, n.write(b)));
	const of = (d: ActivityStripItem) => d.a + (d.b ?? 0);
	const top = past.reduce((best, d) => (of(d) > of(best) ? d : best), past[0]);
	if (top) lines.push(n.words.peak(top.label, n.write(of(top))));
	return `${lines.join(". ")}.`;
}
