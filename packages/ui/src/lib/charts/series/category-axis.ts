// ─── The category axis of a cartesian chart ──────────────────────────────────────────────────────────
import type { Cartesian } from "./cartesian.js";

/** `bars`: some series is a bar, which needs room at both ends of a line chart. */
export function categoryAxis(c: Cartesian, bars: boolean) {
	const title =
		c.rowTitle || c.titleFormatter
			? (p: any) =>
					c.rowTitle
						? c.rowTitle(p.value, p.seriesData?.[0]?.dataIndex ?? c.categories.indexOf(p.value))
						: c.titleFormatter!(p.value)
			: undefined;
	return {
		type: "category" as const,
		data: c.categories,
		...(c.hideCategories ? { show: false } : {}),
		// The header of an axis tooltip is its axis pointer's label, shown or not.
		...(title ? { axisPointer: { label: { formatter: title } } } : {}),
		...(c.kind === "line" ? { boundaryGap: !!c.area || bars } : {}),
	};
}
