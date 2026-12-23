// ─── Line series builder ────────────────────────────────────────────────────
// Smooth curve, dot grows on hover, no blur — see theme.ts hover design rules.

type Row = readonly unknown[];
/** A value with nothing on either side. */
export const alone = (data: Row, i: number): boolean =>
	data[i] != null && data[i - 1] == null && data[i + 1] == null;

/** A line needs two points: a value between two gaps would not be drawn at all, so it is a dot. */
export const lonePoints = (data: Row): Record<string, unknown> =>
	data.some((_, i) => alone(data, i))
		? {
				showSymbol: true,
				symbolSize: (_v: unknown, p: { dataIndex: number }) => (alone(data, p.dataIndex) ? 6 : 0),
			}
		: {};

/** Points that stay drawn: all of them, or one flag per category. */
export const marked = (dots: true | boolean[], size = 8): Record<string, unknown> => ({
	showSymbol: true,
	symbolSize: (_v: unknown, p: { dataIndex: number }) =>
		dots === true || dots[p.dataIndex] ? size : 0,
});

export function lineSeries(s: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		type: "line",
		smooth: true,
		symbolSize: 5,
		showSymbol: false,
		emphasis: {
			disabled: false,
			scale: false,
			itemStyle: { shadowBlur: 10, shadowColor: "rgba(0,0,0,0.25)" },
			lineStyle: { width: 3 },
		},
		animationDuration: 1000,
		animationEasing: "cubicOut" as const,
		...s,
	};
}
