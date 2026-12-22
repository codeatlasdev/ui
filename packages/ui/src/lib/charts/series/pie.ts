// ─── Pie/donut series builder ───────────────────────────────────────────────
// A gap between slices, scale-out on hover, no text on the canvas: the names are in the list under it and in
// the centre, where they wrap, translate and take the theme's colours (#2406).

export function pieSeries(s: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		type: "pie",
		itemStyle: { borderRadius: 6, borderWidth: 0 },
		label: { show: false },
		labelLine: { show: false },
		emphasis: { scale: true, scaleSize: 5, label: { show: false } },
		animationType: "expansion" as const,
		animationDuration: 900,
		animationEasing: "cubicOut" as const,
		...s,
	};
}
