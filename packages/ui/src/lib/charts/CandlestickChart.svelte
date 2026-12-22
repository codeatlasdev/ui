<script lang="ts">
	// ─── CandlestickChart: open, high, low and close per period, with a table for assistive tech ────────
	// A rising period is hollow and a falling one filled, so the direction never rests on colour alone.
	import type { ComponentProps, Snippet } from "svelte";
	import type { EChartsOption } from "echarts";
	import { escapeHtml } from "../utils/html.js";
	import { charts } from "../i18n/groups/charts.js";
	import { useLocale, useMessages } from "../i18n/state.svelte.js";
	import ChartFrame from "./ChartFrame.svelte";
	import { chartStatus } from "./option.js";
	import { canvasColor } from "./palette.js";
	import { candleRows } from "./shapes.js";
	import { withChartTheme } from "./theme.js";
	import { chartTokens, useChartScope } from "./tokens.js";
	import type { Candle } from "./types.js";
	import { numberWriter } from "../utils/format.js";

	/** Other attributes go to the root `<ChartFrame>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartFrame>, "data" | "label" | "valueFormatter" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "name" | "table" | "status" | "ghost" | "children"> {
		/** One candle per period, in time order. */
		data: Candle[];
		/** Accessible name of the chart. Default: "Candlestick chart". */
		label?: string;
		/** How a price is written on the axis, in the tooltip and in the table. Default: the locale's number format. */
		valueFormatter?: (value: number) => string;
		height?: string;
		class?: string;
		/** No data yet: a baseline and a line of text in the same box (`emptyState` puts your own there). A chart with no candles is empty without it. */
		empty?: boolean;
		emptyLabel?: string;
		/** Your own content for the empty chart, in its box: an `EmptyState` with the next step. */
		emptyState?: Snippet;
		/** Data is on its way: a skeleton in the same box. */
		loading?: boolean;
	}

	let { data, label, valueFormatter, height = "320px", class: className = "", empty = false, emptyLabel, loading = false, ...rest }: Props = $props();
	const msg = useMessages(charts);
	const locale = useLocale();
	const write = $derived(valueFormatter ?? numberWriter(locale));
	const status = $derived(chartStatus(loading, empty, data.length > 0));
	const scope = useChartScope();
	const signed = (change: number) => (change > 0 ? "+" : change < 0 ? "-" : "") + write(Math.abs(change));

	const option = $derived.by<EChartsOption>(() => {
		const t = chartTokens(scope.el);
		const up = canvasColor(t.success);
		const down = canvasColor(t.error);
		return withChartTheme({
			xAxis: { type: "category", data: data.map((d) => d.label) },
			yAxis: { type: "value", scale: true, axisLabel: { formatter: (v: number) => write(v) } },
			legend: { show: false },
			tooltip: {
				trigger: "axis",
				axisPointer: { type: "cross" },
				formatter: (params: unknown) => {
					const i = (params as { dataIndex: number }[])[0]?.dataIndex ?? 0;
					const c = data[i];
					if (!c) return "";
					const m = msg().charts;
					const row = (k: string, v: string) => `<div>${k}: <b>${escapeHtml(v)}</b></div>`;
					return `<div>${escapeHtml(c.label)}</div>${row(m.open, write(c.open))}${row(m.high, write(c.high))}${row(m.low, write(c.low))}${row(m.close, write(c.close))}`;
				},
			},
			series: [
				{
					type: "candlestick",
					// [open, close, lowest, highest]
					data: data.map((d) => [d.open, d.close, d.low, d.high]),
					itemStyle: { color: "rgba(0,0,0,0)", color0: down, borderColor: up, borderColor0: down, borderWidth: 1.5 },
				},
			],
		}, scope.el);
	});
	const name = $derived(label ?? msg().charts.candlestick);
	const changes = $derived(candleRows(data));
	const table = $derived({
		head: [msg().charts.period, msg().charts.open, msg().charts.high, msg().charts.low, msg().charts.close, msg().charts.change],
		rows: data.map((c, i) => [c.label, write(c.open), write(c.high), write(c.low), write(c.close), signed(changes[i].change)]),
	});
</script>

<ChartFrame {...rest} {option} {name} {table} {height} class={className} {status} {emptyLabel} ghost="line" />
