// ─── A `[low, high]` series (#2326) ──────────────────────────────────────────────────────────────────
// ECharts has no range area: an unpainted line at `low`, and `high - low` stacked on it, filled.
import type { CartesianSeries } from "../types.js";
import { alone, lineSeries } from "./line.js";

export type Written = { valueFormatter: (v: number, index: number) => string };

/** The two series of band number `at`; `extra` is the curve and axis, `write` the format of each end, `flat` a chart whose values run sideways. */
export function bandSeries(
	s: CartesianSeries,
	at: number,
	extra: object,
	write: Written,
	flat = false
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
	// An area needs two points: a pair between two gaps is a stroke from low to high.
	const lone = pairs.flatMap((p, i) =>
		p && alone(pairs, i) ? [p.map((v) => ({ coord: flat ? [v, i] : [i, v] }))] : []
	);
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
			areaStyle: { opacity: s.opacity ?? 0.2, ...(color ? { color } : {}) },
			...(lone.length
				? {
						markLine: {
							silent: true,
							symbol: "none",
							label: { show: false },
							lineStyle: { type: "solid", width: 8, opacity: 0.35, ...(color ? { color } : {}) },
							data: lone,
						},
					}
				: {}),
			tooltip: {
				valueFormatter: (_: unknown, i: number) => {
					const p = pairs[i];
					return p ? `${write.valueFormatter(p[0], i)} – ${write.valueFormatter(p[1], i)}` : "";
				},
			},
		}),
	];
}
