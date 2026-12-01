// ─── Quiet hours: a range of two clock times that may cross midnight ──────────

/** A quiet range. `start` and `end` are 24-hour "HH:MM"; `crossesMidnight` is true when `end` is the next day (22:00 to 07:00). */
export interface QuietHours {
	start: string;
	end: string;
	crossesMidnight: boolean;
}

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * The range from `start` to `end` ("HH:MM", 24-hour), or `null` when a time is not a valid clock time or the
 * two are equal (an empty range). `end` before `start` is a range that crosses midnight, not an error.
 */
export function quietHours(start: string, end: string): QuietHours | null {
	if (!CLOCK.test(start) || !CLOCK.test(end) || start === end) return null;
	return { start, end, crossesMidnight: end < start };
}

/** Whether `at` ("HH:MM") falls in `range`: the start is inside, the end is not. */
export function isQuietAt(range: QuietHours, at: string): boolean {
	return range.crossesMidnight
		? at >= range.start || at < range.end
		: at >= range.start && at < range.end;
}
