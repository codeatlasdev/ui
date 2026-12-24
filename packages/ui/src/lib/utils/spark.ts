// ─── A sparkline's series: gaps, "no data yet" and the SVG shape ─────────────────────────────────────
// Pure, no chart library: the ECharts `Sparkline` (`@codeatlasdev/ui/charts`) and the root `TrendLine` read the
// same rules, so a gap, a lone value and an all-zero series look the same in both (#1462, #1796, #1889).

/**
 * A series that may have holes: a missing value (`null`, `undefined`, `NaN`, `Infinity`) is a gap, `null` in
 * `values`. `isolated[i]` is a value with no value beside it, which a line cannot draw (it needs two
 * points) and a dot must; `count` is how many values are there.
 */
export function sparkGaps(data: readonly (number | null | undefined)[]) {
	const values = data.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null));
	const isolated = values.map(
		(v, i) => v !== null && values[i - 1] == null && values[i + 1] == null
	);
	return { values, isolated, count: values.filter((v) => v !== null).length };
}

/**
 * What a sparkline shows: `loading`, `empty` ("no data yet") when fewer than `minPoints` values are there,
 * else `ready`. Only missing values make a series empty (#1796): zeros are measurements (an idle CPU, a quiet
 * queue) and draw a flat line. To say "no data yet" for a slot, pass `null`, not `0`.
 */
export function sparkStatus(
	gaps: { count: number },
	minPoints: number,
	loading = false
): "loading" | "empty" | "ready" {
	if (loading) return "loading";
	return gaps.count < minPoints ? "empty" : "ready";
}

/** Where values sit in the 0..100 height: inside a margin, so a 2px stroke at the edge is never cut. */
const TOP = 4;
const BOTTOM = 96;
const round = (n: number) => Math.round(n * 100) / 100;

export interface TrendShape {
	/** The plot is `width` x 100 (`viewBox="0 0 {width} 100"`, stretched to the box). */
	width: number;
	/** `line`: one subpath per run of two or more values. */
	line: string;
	/** `line`: a value with no neighbour, which no line can draw: a dot at (`x`, `y`). */
	dots: { x: number; y: number }[];
	/** `line`: the fill under each run of two or more values, down to the plot's bottom edge. */
	area: string;
	/** `bar`: one bar per value, standing on zero (hanging from it for a negative value). */
	bars: { x: number; y: number; height: number }[];
}

/**
 * The SVG of a sparkline. The scale includes 0, as the ECharts value axis does, so an all-zero series is a flat line
 * at the bottom and a constant one sits at the top; `min` and `max` replace either end, and a value outside is
 * clamped to it.
 */
export function trendShape(
	data: readonly (number | null | undefined)[],
	variant: "line" | "bar",
	{ min, max }: { min?: number; max?: number } = {}
): TrendShape {
	const { values, isolated } = sparkGaps(data);
	const present = values.filter((v): v is number => v !== null);
	const lo = min ?? present.reduce((a, b) => Math.min(a, b), 0);
	const top = max ?? present.reduce((a, b) => Math.max(a, b), 0);
	const hi = top > lo ? top : lo + 1;
	const y = (v: number) =>
		round(TOP + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (BOTTOM - TOP));
	if (variant === "bar") {
		const base = y(0);
		const bars = values.flatMap((v, i) =>
			v === null
				? []
				: [{ x: round(i + 0.2), y: Math.min(y(v), base), height: round(Math.abs(base - y(v))) }]
		);
		return { width: values.length, line: "", area: "", dots: [], bars };
	}
	let line = "";
	let area = "";
	const dots: TrendShape["dots"] = [];
	let run: string[] = [];
	const close = (end: number) => {
		if (run.length > 1) area += `M${end - run.length + 1} 100L${run.join("L")}L${end} 100Z`;
		run = [];
	};
	values.forEach((v, i) => {
		if (v === null) return close(i - 1);
		if (isolated[i]) return dots.push({ x: i, y: y(v) });
		const at = `${i} ${y(v)}`;
		line += `${run.length ? "L" : "M"}${at}`;
		run.push(at);
		if (values[i + 1] == null) close(i);
	});
	return { width: Math.max(values.length - 1, 1), line, area, dots, bars: [] };
}
