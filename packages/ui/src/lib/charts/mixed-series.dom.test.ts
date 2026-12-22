import { describe, expect, it } from "bun:test";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import BarChart from "./BarChart.svelte";
import LineChart from "./LineChart.svelte";

const charts = recordCharts();
const categories = ["a", "b", "c"];
const draw = async (component: typeof BarChart, props: Record<string, unknown>) => {
	charts.reset();
	render(component, { categories, ...props } as any);
	return charts.last();
};

describe("mixed cartesian series (#2326)", () => {
	it("draws two bar stacks and a dashed line with a gap", async () => {
		const o = await draw(BarChart, {
			series: [
				{ name: "Plan", data: [1, 2, 3], stack: "a" },
				{ name: "Actual", data: [1, 2, 3], stack: "b" },
				{ name: "Rate", data: [10, null, 30], type: "line", dashed: true, curve: "step" },
			],
		});
		expect(o.series.map((s: any) => [s.type, s.stack])).toEqual([
			["bar", "a"],
			["bar", "b"],
			["line", undefined],
		]);
		expect([...o.series[2].data]).toEqual([10, null, 30]);
		expect(o.series[2]).toMatchObject({ smooth: false, step: "middle" });
		expect(o.series[2].lineStyle.type).toBe("dashed");
		expect(o.series[2].connectNulls).toBeUndefined();
	});

	it("draws a value alone between two gaps as a dot, not as nothing", async () => {
		const shown = async (data: (number | null)[], extra = {}) => {
			const [s] = (await draw(LineChart, { series: [{ name: "Rate", data }], ...extra })).series;
			const size = (dataIndex: number) =>
				typeof s.symbolSize === "function" ? s.symbolSize(0, { dataIndex }) : s.symbolSize;
			return data.map((_, i) => s.showSymbol && size(i) > 0);
		};
		expect(await shown([10, null, 30])).toEqual([true, false, true]);
		expect(await shown([1, 2, null])).toEqual([false, false, false]);
		expect(await shown([1, 2, 3])).toEqual([false, false, false]);
		// With `onselect` every point is something to click.
		expect(await shown([10, null, 30, 28], { onselect: () => {} })).toEqual([
			true,
			true,
			true,
			true,
		]);
	});

	it("puts a series on a right axis with its own formatter and the theme's axis", async () => {
		const o = await draw(BarChart, {
			series: [
				{ name: "Sales", data: [1, 2, 3] },
				{ name: "Rate", data: [1, 2, 3], type: "line", axis: "right" },
			],
			valueFormatter: (v: number) => `$${v}`,
			rightValueFormatter: (v: number) => `${v}%`,
		});
		const [left, right] = o.yAxis;
		expect(left.axisLabel.formatter(5)).toBe("$5");
		expect(right.axisLabel.formatter(5)).toBe("5%");
		expect(right.axisLabel.fontSize).toBe(11);
		expect(o.series[1].yAxisIndex).toBe(1);
		expect(o.series[1].tooltip.valueFormatter(5)).toBe("5%");
	});

	it("draws a [low, high] alone between two gaps as a stroke from low to high", async () => {
		const strokes = async (data: ([number, number] | null)[]) => {
			const o = await draw(LineChart, { series: [{ name: "Range", data }] });
			return o.series
				.flatMap((x: any) => x.markLine?.data ?? [])
				.map((ends: any) => ends.map((e: any) => e.coord));
		};
		expect(await strokes([[-2, 3], null, [4, 9]])).toEqual([
			[
				[0, -2],
				[0, 3],
			],
			[
				[2, 4],
				[2, 9],
			],
		]);
		expect(await strokes([[1, 2], [2, 3], null])).toEqual([]);
	});

	it("draws [low, high] as one band: one legend entry, one tooltip row", async () => {
		const o = await draw(LineChart, {
			series: [{ name: "Range", data: [[-2, 3], null, [4, 9]] }],
		});
		const [base, band] = o.series;
		expect(base).toMatchObject({ name: "Range", data: [-2, null, 4], tooltip: { show: false } });
		expect(band).toMatchObject({ name: "Range", data: [5, null, 5], stack: base.stack });
		expect([base.stackStrategy, band.stackStrategy]).toEqual(["all", "all"]);
		expect(band.areaStyle.opacity).toBeGreaterThan(0);
		expect(band.tooltip.valueFormatter(5, 0)).toBe("-2 – 3");
		expect(o.legend.show).toBe(false);
	});

	it("leaves a plain chart as it was", async () => {
		const o = await draw(BarChart, { series: [{ name: "S", data: [1, 2, 3] }], stacked: true });
		expect(Array.isArray(o.yAxis)).toBe(false);
		expect(Object.keys(o.series[0]).sort()).toEqual(
			[
				"animationDelay",
				"animationDuration",
				"animationEasing",
				"barMaxWidth",
				"data",
				"emphasis",
				"itemStyle",
				"name",
				"stack",
				"type",
			].sort()
		);
	});
});
