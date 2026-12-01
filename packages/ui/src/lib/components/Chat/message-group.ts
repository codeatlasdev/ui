/** Where a message sits in a run from one author (the bubble layout reads it as `grouped`). */
export type MessageRun = "single" | "first" | "middle" | "last";

export interface MessageGroupOptions<T> {
	/** Who wrote it. Runs break when this changes. */
	author: (item: T) => string | number;
	/** When it was sent: a `Date`, epoch milliseconds or anything `new Date()` accepts. */
	time: (item: T) => Date | number | string;
	/** Longest silence inside a run, in milliseconds. Default 7 minutes. */
	gap?: number;
	/** Whether two instants are the same day. Default: the same local calendar date. */
	sameDay?: (a: Date, b: Date) => boolean;
}

export interface GroupedMessage<T> {
	item: T;
	/** Position in its run: feeds `MessageBubble`'s `grouped`. */
	grouped: MessageRun;
	/** A continuation of the run above: feeds `MessageRow`'s `compact` (no avatar, name or full header). */
	compact: boolean;
	/** The first message of its calendar day: where a day separator goes. */
	dayStart: boolean;
}

const sameLocalDay = (a: Date, b: Date) =>
	a.getFullYear() === b.getFullYear() &&
	a.getMonth() === b.getMonth() &&
	a.getDate() === b.getDate();

/**
 * Splits a chronological list into runs: a message continues the one above while it has the same author, is
 * at most `gap` after it and falls on the same day. One pass gives both layouts what they need, so a list
 * can switch between bubbles (`grouped`) and flat rows (`compact`) without recomputing.
 *
 * Usage:
 *   const rows = groupMessages(messages, { author: (m) => m.userId, time: (m) => m.sentAt });
 */
export function groupMessages<T>(
	items: readonly T[],
	{ author, time, gap = 7 * 60_000, sameDay = sameLocalDay }: MessageGroupOptions<T>
): GroupedMessage<T>[] {
	const at = items.map((it) => new Date(time(it)));
	const who = items.map(author);
	const continues = (i: number) =>
		i > 0 &&
		who[i] === who[i - 1] &&
		sameDay(at[i - 1], at[i]) &&
		at[i].getTime() - at[i - 1].getTime() <= gap;
	return items.map((item, i) => {
		const prev = continues(i);
		const next = i + 1 < items.length && continues(i + 1);
		return {
			item,
			grouped: prev ? (next ? "middle" : "last") : next ? "first" : "single",
			compact: prev,
			dayStart: i === 0 || !sameDay(at[i - 1], at[i]),
		};
	});
}
