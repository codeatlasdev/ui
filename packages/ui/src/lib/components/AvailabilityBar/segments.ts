export type AvailabilityStatus = "up" | "degraded" | "down";

export interface AvailabilityInterval {
	from: Date | number | string;
	to: Date | number | string;
	status: AvailabilityStatus;
}

export interface AvailabilitySegment {
	/** `gap` is a stretch no interval covers: no data, not "up". */
	status: AvailabilityStatus | "gap";
	/** Milliseconds since the epoch. */
	from: number;
	to: number;
	/** Share of the whole range, 0 to 100. */
	share: number;
}

const ms = (v: Date | number | string | undefined): number =>
	v === undefined
		? Number.NaN
		: v instanceof Date
			? v.getTime()
			: typeof v === "number"
				? v
				: Date.parse(v);

/**
 * The bar as contiguous segments that tile `range` exactly (default: the first start to the last end).
 * Intervals are clipped to the range and may come in any order; where two overlap the later one (by
 * start) wins; an interval with a missing or invalid time is skipped; a stretch no interval covers is a
 * `gap`, never availability. Neighbours with the same status merge.
 */
export function availabilitySegments(
	intervals: readonly AvailabilityInterval[],
	range: { from?: Date | number | string; to?: Date | number | string } = {}
): AvailabilitySegment[] {
	const valid = intervals
		.map((i) => ({ from: ms(i.from), to: ms(i.to), status: i.status }))
		.filter((i) => Number.isFinite(i.from) && Number.isFinite(i.to) && i.to > i.from)
		.sort((a, b) => a.from - b.from);
	const start = Number.isFinite(ms(range.from))
		? ms(range.from)
		: valid.reduce((n, i) => Math.min(n, i.from), Infinity);
	const end = Number.isFinite(ms(range.to))
		? ms(range.to)
		: valid.reduce((n, i) => Math.max(n, i.to), -Infinity);
	if (!(end > start)) return [];

	const cuts = [
		...new Set([
			start,
			end,
			...valid.flatMap((i) => [i.from, i.to]).filter((t) => t > start && t < end),
		]),
	].sort((a, b) => a - b);
	const out: AvailabilitySegment[] = [];
	for (let k = 0; k < cuts.length - 1; k++) {
		const [from, to] = [cuts[k], cuts[k + 1]];
		const cover = valid.filter((i) => i.from <= from && i.to >= to).pop();
		const status = cover?.status ?? "gap";
		const last = out[out.length - 1];
		if (last?.status === status) last.to = to;
		else out.push({ status, from, to, share: 0 });
	}
	for (const s of out) s.share = ((s.to - s.from) / (end - start)) * 100;
	return out;
}
