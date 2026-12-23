// ─── Ticks of a value axis (#2729) ────────────────────────────────────────────────────────────────────
import type { CartesianSeries } from "../types.js";

/** Counts have no halves: an axis whose values are all whole numbers ticks at whole numbers. */
export const whole = (series: CartesianSeries[], side: "left" | "right") =>
	series
		.filter((s) => (s.axis ?? "left") === side)
		.every((s) => s.data.flat().every((v) => v === null || Number.isInteger(v)))
		? { minInterval: 1 }
		: {};
