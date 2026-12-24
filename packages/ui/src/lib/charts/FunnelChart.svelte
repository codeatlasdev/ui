<script lang="ts">
	// ─── FunnelChart: stages from widest to narrowest, with a table for assistive tech ──────────────────
	import type { ComponentProps, Snippet } from "svelte";
	import type { EChartsOption } from "echarts";
	import { charts } from "../i18n/groups/charts.js";
	import { useLocale, useMessages } from "../i18n/state.svelte.js";
	import ChartFrame from "./ChartFrame.svelte";
	import { chartStatus } from "./option.js";
	import { chartPalette } from "./palette.js";
	import { readableOn } from "../utils/css-color.js";
	import { funnelRows } from "./shapes.js";
	import { withChartTheme } from "./theme.js";
	import { chartTokens, useChartScope } from "./tokens.js";
	import type { ChartSlice } from "./types.js";
	import { numberWriter } from "../utils/format.js";

	/** Other attributes go to the root `<ChartFrame>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartFrame>, "data" | "label" | "valueFormatter" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "name" | "table" | "status" | "children"> {
		/** The stages in funnel order; each one is also shown as a share of the first. */
		data: ChartSlice[];
		/** Accessible name of the chart. Default: "Funnel chart". */
		label?: string;
		/** How a value is written in the tooltip and the table. Default: the locale's number format. */
		valueFormatter?: (value: number) => string;
		height?: string;
		class?: string;
		/** No data yet: a baseline and a line of text in the same box (`emptyState` puts your own there). A chart with no stages is empty without it. */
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

	const palette = $derived(chartPalette(scope.el));
	const ink = $derived(chartTokens(scope.el).textPrimary);
	const widest = $derived(data.reduce((n, d) => Math.max(n, d.value), 0));
	const option = $derived<EChartsOption>(
		withChartTheme({
			tooltip: { trigger: "item", valueFormatter: (v) => write(v as number) },
			legend: { show: false },
			series: [
				{
					type: "funnel",
					sort: "none",
					left: "6%",
					width: "88%",
					top: 12,
					bottom: 12,
					gap: 3,
					minSize: "4%",
					itemStyle: { borderWidth: 0, borderRadius: 4 },
					label: { show: true, fontFamily: chartTokens(scope.el).fontSans, formatter: "{b}" },
					labelLine: { length: 8, lineStyle: { width: 0 } },
					emphasis: { label: { fontWeight: "bold" } },
					data: data.map((d, i) => {
						const color = palette[i % palette.length];
						// Inside when the name fits in the stage of a phone-wide chart (about 7px a letter in 280px); else beside it.
						const inside = !widest || (d.value / widest) * 280 > d.name.length * 7 + 8;
						return { ...d, itemStyle: { color }, label: inside ? { position: "inside", color: readableOn(color) } : { position: "right", color: ink } };
					}),
				},
			],
		}, scope.el),
	);
	const name = $derived(label ?? msg().charts.funnel);
	const table = $derived({
		head: [msg().charts.stage, msg().charts.value, msg().charts.share],
		rows: funnelRows(data).map((r) => [r.name, write(r.value), `${r.share}%`]),
	});
</script>

<ChartFrame {...rest} {option} {name} {table} {height} class={className} {status} {emptyLabel} />
