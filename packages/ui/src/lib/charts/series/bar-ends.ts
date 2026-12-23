// ─── Rounded bar ends (#2406) ───────────────────────────────────────────────
// A bar is round where it ends: right when horizontal, below zero at the other side, and in a stack only
// on the last piece of each column.

type Value = number | null | [number, number];
export interface Bar {
	data: Value[];
	stack?: string;
	colors?: (string | undefined)[];
	radius?: number;
}

const R = 6;

/** The corners of a bar's end; `down` is the end of a negative value. */
export const endCorners = (horizontal: boolean, down = false, r = R): number[] =>
	horizontal ? (down ? [r, 0, 0, r] : [0, r, r, 0]) : down ? [0, 0, r, r] : [r, r, 0, 0];

const sign = (v: Value | undefined) => (typeof v === "number" ? Math.sign(v) : 0);

/** The data of `bars[at]`; a value with a colour, or corners other than `endCorners(horizontal)`, carries its own. */
export function barData(bars: Bar[], at: number, horizontal: boolean) {
	const bar = bars[at];
	const above = bar.stack ? bars.slice(at + 1).filter((b) => b.stack === bar.stack) : [];
	return bar.data.map((value, i) => {
		const s = sign(value);
		if (!s) return value;
		const covered = above.some((b) => sign(b.data[i]) === s);
		const color = bar.colors?.[i];
		const corners =
			covered || s < 0
				? { borderRadius: covered ? 0 : endCorners(horizontal, true, bar.radius) }
				: undefined;
		return color || corners
			? { value, itemStyle: { ...corners, ...(color ? { color } : {}) } }
			: value;
	});
}
