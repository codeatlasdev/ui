import { describe, expect, it } from "bun:test";
import { tick } from "svelte";
import { recordCharts } from "../../../tests/_helpers/dom-layer/charts.ts";
import { checkA11y, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import BarChart from "./BarChart.svelte";
import FunnelChart from "./FunnelChart.svelte";
import GaugeChart from "./GaugeChart.svelte";
import PieChart from "./PieChart.svelte";
import ScatterChart from "./ScatterChart.svelte";

const charts = recordCharts();
const draw = async (component: any, props: Record<string, unknown>) => {
	const view = render(component, props as any);
	return { ...view, option: await charts.last() };
};
const slices = [
	{ name: "Organic", value: 3 },
	{ name: "Direct", value: 1 },
];
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, " ").trim();

describe("a donut and its legend (#2406)", () => {
	it("reads the slice under the pointer in the centre, not in a box over it", async () => {
		const { container, option } = await draw(PieChart, {
			data: slices,
			donut: true,
			centerLabel: { value: "100%", label: "All channels" },
		});
		const centre = () => text(container.querySelector(".ca-pie-center"));
		expect(option.tooltip.show).toBe(false);
		expect(option.series[0].emphasis.label.show).toBe(false);
		expect(centre()).toBe("100% All channels");
		charts.fire("mouseover", { dataIndex: 1 });
		await tick();
		expect(centre()).toBe("25% Direct");
		charts.fire("mouseout");
		await tick();
		expect(centre()).toBe("100% All channels");
	});

	it("lists every slice with its share, as text", async () => {
		const { container, option } = await draw(PieChart, { data: slices });
		expect(option.legend.show).toBe(false);
		expect([...container.querySelectorAll("li")].map(text)).toEqual(["Organic 75%", "Direct 25%"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("says 0% when nothing was counted", async () => {
		const { container } = await draw(PieChart, { data: [{ name: "Organic", value: 0 }] });
		expect(text(container.querySelector("li"))).toBe("Organic 0%");
	});

	it("writes a value the way the app does", async () => {
		const { option } = await draw(PieChart, {
			data: [{ name: "<b>Ads</b>", value: 5 }],
			valueFormatter: (v: number) => `$${v}`,
		});
		const tip = option.tooltip.formatter({ name: "<b>Ads</b>", value: 5 });
		expect(tip).toContain("$5");
		expect(tip).toContain("100%");
		expect(tip).toContain("&lt;b&gt;Ads");
	});
});

describe("charts keep the theme and their own numbers (#2406)", () => {
	it("scatter: both axes are named and wear the theme", async () => {
		const { option } = await draw(ScatterChart, {
			series: [{ name: "A", data: [[1, 2]] }],
			xName: "Hours",
			yName: "Orders",
		});
		expect([option.xAxis.name, option.yAxis.name]).toEqual(["Hours", "Orders"]);
		for (const axis of [option.xAxis, option.yAxis]) {
			expect(axis.axisLabel.fontSize).toBe(11);
			expect(axis.splitLine.lineStyle.type).toBe("dashed");
		}
	});

	it("a tooltip is opaque: it is read over the data", async () => {
		const { option } = await draw(BarChart, {
			categories: ["a"],
			series: [{ name: "A", data: [1] }],
		});
		expect(option.tooltip.extraCssText).not.toContain("backdrop-filter");
	});

	it("a tooltip stays off the axis labels on the left in a narrow card", async () => {
		const { option } = await draw(BarChart, {
			categories: ["a"],
			series: [{ name: "A", data: [1] }],
		});
		const left = (pointer: number) =>
			option.tooltip.position([pointer, 90], null, null, null, {
				contentSize: [149, 74],
				viewSize: [306, 260],
			})[0];
		// No room for the whole gap on the right: closer to the pointer, not over the labels.
		expect(left(150)).toBe(157);
		// Past the middle the left side has the room.
		expect(left(280)).toBe(115);
	});

	it("ring: the arc is the share between min and max", async () => {
		const { option } = await draw(GaugeChart, { value: 75, min: 50, max: 100, variant: "ring" });
		expect(option.series[0].axisLine.lineStyle.color[0][0]).toBe(0.5);
	});

	it("funnel: a stage too narrow for its name carries it outside", async () => {
		const { option } = await draw(FunnelChart, {
			data: [
				{ name: "Visits", value: 900 },
				{ name: "Paid", value: 40 },
			],
		});
		expect(option.series[0].data.map((d: any) => d.label.position)).toEqual(["inside", "right"]);
	});
});

describe("a bar is round only where it ends (#2406)", () => {
	const corners = (o: any, s: number, i: number) => {
		const datum = o.series[s].data[i];
		return datum?.itemStyle?.borderRadius ?? o.series[s].itemStyle.borderRadius;
	};
	const bars = (props: object) => draw(BarChart, { categories: ["a", "b"], ...props });

	it("on the right when horizontal, at the bottom when negative", async () => {
		const flat = await bars({ series: [{ name: "A", data: [1, -1] }], horizontal: true });
		expect(corners(flat.option, 0, 0)).toEqual([0, 6, 6, 0]);
		expect(corners(flat.option, 0, 1)).toEqual([6, 0, 0, 6]);
	});

	it("on the last piece of a stack, whichever series that is", async () => {
		const { option } = await bars({
			stacked: true,
			series: [
				{ name: "A", data: [1, 1] },
				{ name: "B", data: [1, 0] },
			],
		});
		expect(corners(option, 0, 0)).toBe(0);
		expect(corners(option, 1, 0)).toEqual([6, 6, 0, 0]);
		expect(corners(option, 0, 1)).toEqual([6, 6, 0, 0]);
	});
});
