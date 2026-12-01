/** Which of a row of items stay visible and which go to the "More" menu. Indexes, in source order. */
export interface TopSplit {
	shown: number[];
	rest: number[];
}

/** What decides where an item goes when the row is short: `moreOnly` waits in the menu, `primary` is the last to leave. */
export interface TopFlags {
	primary?: boolean;
	moreOnly?: boolean;
}

/**
 * Splits a row of items between the bar and a "More" menu, from measured widths only (so the same room
 * always gives the same split, however the window got there).
 *
 * - `widths` null (nothing measured yet): every item stays, none is hidden.
 * - A `moreOnly` item starts in the menu; the other items start on the bar.
 * - While the bar is too long, items leave from the end: the ones that are not `primary` first, then the
 *   `primary` ones. The `active` item never leaves, and the menu's own width and gap count only once
 *   something is in it.
 *
 * `room` is the width the bar has, `moreWidth` the width of the "More" button, `gap` the space between items.
 */
export function splitTopNav(
	flags: readonly TopFlags[],
	widths: readonly number[] | null,
	room: number,
	moreWidth: number,
	active: number,
	gap: number
): TopSplit {
	const all = flags.map((_, i) => i);
	if (!widths) return { shown: all, rest: [] };
	const shown = all.filter((i) => i === active || !flags[i].moreOnly);
	const used = () => {
		const sum = shown.reduce((n, i) => n + widths[i], 0) + Math.max(0, shown.length - 1) * gap;
		return shown.length < all.length ? sum + moreWidth + gap : sum;
	};
	for (const primary of [false, true]) {
		for (let at = shown.length - 1; at >= 0 && used() > room; at--) {
			const i = shown[at];
			if (i !== active && !!flags[i].primary === primary) shown.splice(at, 1);
		}
	}
	return { shown, rest: all.filter((i) => !shown.includes(i)) };
}

/** What `readRuler` measured: the width of every item, of the "More" button, the gap and the room. */
export interface RulerReading {
	widths: number[];
	moreWidth: number;
	gap: number;
	room: number;
}

/**
 * Reads a hidden ruler: a list holding every item at its natural width and, last, the "More" button.
 * `room` is the width of the visible bar. `null` until the ruler holds `count` items plus the button, and
 * while the bar is not laid out (a hidden bar reads 0 everywhere and would drop every item).
 */
export function readRuler(
	bar: HTMLElement,
	ruler: HTMLElement,
	count: number
): RulerReading | null {
	if (!bar.clientWidth) return null;
	const widths = Array.from(ruler.children, (c) => c.getBoundingClientRect().width);
	if (widths.length !== count + 1) return null;
	const moreWidth = widths.pop() ?? 0;
	return {
		widths,
		moreWidth,
		gap: Number.parseFloat(getComputedStyle(ruler).columnGap) || 0,
		room: bar.clientWidth,
	};
}
