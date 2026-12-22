import { describe, expect, it } from "bun:test";
import type { EChartsOption } from "echarts";
import { valueFormatting } from "./option.ts";
import { withChartTheme } from "./theme.ts";

const legendOf = (option: EChartsOption) =>
	(withChartTheme(option).legend as { show?: boolean }).show;
const bars = (...names: string[]) =>
	names.map((name) => ({ name, type: "bar" as const, data: [1] }));

describe("chart axis (#2237)", () => {
	it("keeps the theme's labels when the caller passes no formatter", () => {
		const { yAxis } = withChartTheme({
			yAxis: { type: "value", axisLabel: undefined },
			series: bars("Sales"),
		});
		expect((yAxis as { axisLabel?: { fontSize: number } }).axisLabel?.fontSize).toBe(11);
	});
});

describe("chart numbers (#2237)", () => {
	it("are written in the app's locale, a formatter wins, and an axis formatter leaves the tooltip alone", () => {
		const text = (fmt: ReturnType<typeof valueFormatting>) => [
			fmt.axisLabel.formatter(1500),
			(fmt.tooltip as { valueFormatter: (v: unknown) => string }).valueFormatter(1500),
		];
		expect(text(valueFormatting(() => "pt-BR"))).toEqual(["1.500", "1.500"]);
		expect(
			text(
				valueFormatting(
					() => "en",
					(n) => `$${n}`
				)
			)
		).toEqual(["$1500", "$1500"]);
		expect(
			text(
				valueFormatting(
					() => "en",
					(n) => `$${n}`,
					() => "1k"
				)
			)
		).toEqual(["1k", "$1500"]);
	});
});

describe("chart legend (#2237)", () => {
	it("is drawn from two series, not for one", () => {
		expect(legendOf({ series: bars("Sales") })).toBe(false);
		expect(legendOf({ series: bars("Sales", "Returns") })).toBe(true);
	});

	it("names the slices of a pie, and the caller decides", () => {
		const pie = [{ type: "pie" as const, data: [{ name: "Pix", value: 1 }] }];
		expect(legendOf({ tooltip: { trigger: "item" }, series: pie })).toBe(true);
		expect(legendOf({ legend: { show: true }, series: bars("Sales") })).toBe(true);
	});
});
