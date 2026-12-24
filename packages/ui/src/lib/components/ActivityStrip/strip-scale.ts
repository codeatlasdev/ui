/** Pure geometry of `ActivityStrip`: where the axis sits and how tall a bar is on its side (#1787). */

/** `shared`: one scale for both sides. `side`: each side up to its own peak, so a quiet side still fills its half. */
export type StripScale = "shared" | "side";
/** `center`: the axis halves the plot. `proportional`: each side gets the share of its peak, from 20% to 80%. */
export type StripAxis = "center" | "proportional";

export interface StripGeometry {
	/** Where the axis sits, in percent of the plot from the top: the height of the side above it. */
	axis: number;
	/** A value above the axis as a percent of its side. */
	a(value: number | undefined): number;
	/** A value below the axis as a percent of its side. */
	b(value: number | undefined): number;
}

const AXIS_MIN = 20;
const AXIS_MAX = 80;

export function stripGeometry(
	data: readonly { a: number; b?: number; target?: number }[],
	{ scale, axis }: { scale: StripScale; axis: StripAxis }
): StripGeometry {
	// A target above every value still fits: it shares the scale of the side above the axis.
	const maxA = data.reduce((n, d) => Math.max(n, d.a, d.target ?? 0), 0);
	const maxB = data.reduce((n, d) => Math.max(n, d.b ?? 0), 0);
	const shared = Math.max(maxA, maxB);
	const of = (max: number) => (v: number | undefined) =>
		v && v > 0 && max > 0 ? (Math.min(v, max) / max) * 100 : 0;
	const share = maxA + maxB > 0 ? (maxA / (maxA + maxB)) * 100 : 50;
	return {
		axis:
			axis === "proportional" && maxA + maxB > 0
				? Math.min(AXIS_MAX, Math.max(AXIS_MIN, Math.round(share)))
				: 50,
		a: of(scale === "side" ? maxA : shared),
		b: of(scale === "side" ? maxB : shared),
	};
}
