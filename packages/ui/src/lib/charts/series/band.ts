// ─── A `[low, high]` series (#2326) ──────────────────────────────────────────────────────────────────
// ECharts has no range area: an unpainted line at `low`, and `high - low` stacked on it, filled.
import type { CartesianSeries } from "../types.js";
import { lineSeries } from "./line.js";

export type Written = { valueFormatter: (v: number) => string };

/** The two series of band number `at`; `extra` is the curve and axis, `write` the format of each end. */
export function bandSeries(
	s: CartesianSeries,
	at: number,
	extra: object,
	write: Written
): Record<string, unknown>[] {
	const pairs = s.data.map((d) => (Array.isArray(d) ? d : null));
	const { color } = s;
	const edge = {
		name: s.name,
		stack: `ca-band-${at}`,
		stackStrategy: "all",
		symbol: "none",
		lineStyle: { opacity: 0 },
		...(color ? { itemStyle: { color } } : {}),
		...extra,
	};
	return [
		lineSeries({
			...edge,
			data: pairs.map((p) => p?.[0] ?? null),
			silent: true,
			tooltip: { show: false },
		}),
		lineSeries({
			...edge,
			data: pairs.map((p) => (p ? p[1] - p[0] : null)),
			areaStyle: { opacity: 0.2, ...(color ? { color } : {}) },
			tooltip: {
				valueFormatter: (_: unknown, i: number) => {
					const p = pairs[i];
					return p ? `${write.valueFormatter(p[0])} – ${write.valueFormatter(p[1])}` : "";
				},
			},
		}),
	];
}
