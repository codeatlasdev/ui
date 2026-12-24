<script lang="ts">
	// ─── SankeyChart: flows between named nodes, with a table for assistive tech ─────────────────────────
	import type { ComponentProps, Snippet } from "svelte";
	import type { EChartsOption } from "echarts";
	import { charts } from "../i18n/groups/charts.js";
	import { useLocale, useMessages } from "../i18n/state.svelte.js";
	import ChartFrame from "./ChartFrame.svelte";
	import { chartStatus } from "./option.js";
	import { assignChartColors } from "./palette.js";
	import { sankeyNodes } from "./shapes.js";
	import { withChartTheme } from "./theme.js";
	import { chartTokens, useChartScope } from "./tokens.js";
	import { tooltipText } from "./tooltip.js";
	import type { SankeyLink } from "./types.js";
	import { numberWriter } from "../utils/format.js";

	/** Other attributes go to the root `<ChartFrame>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartFrame>, "links" | "label" | "valueFormatter" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "name" | "table" | "status" | "children"> {
		/** The flows. Nodes come from the names; the flows must not loop back (A to B to A). */
		links: SankeyLink[];
		/** Accessible name of the chart. Default: "Flow chart". */
		label?: string;
		/** How a value is written in the tooltip and the table. Default: the locale's number format. */
		valueFormatter?: (value: number) => string;
		height?: string;
		class?: string;
		/** No data yet: a baseline and a line of text in the same box (`emptyState` puts your own there). A chart with no flows is empty without it. */
		empty?: boolean;
		emptyLabel?: string;
		/** Your own content for the empty chart, in its box: an `EmptyState` with the next step. */
		emptyState?: Snippet;
		/** Data is on its way: a skeleton in the same box. */
		loading?: boolean;
	}

	let { links, label, valueFormatter, height = "320px", class: className = "", empty = false, emptyLabel, loading = false, ...rest }: Props = $props();
	const msg = useMessages(charts);
	const locale = useLocale();
	const write = $derived(valueFormatter ?? numberWriter(locale));
	const status = $derived(chartStatus(loading, empty, links.length > 0));
	const scope = useChartScope();

	const option = $derived.by<EChartsOption>(() => {
		const names = sankeyNodes(links);
		// A node keeps its colour in every chart of the theme: the same assignment as a pie slice or a bar series.
		const colors = assignChartColors(names, { scope: scope.el });
		const t = chartTokens(scope.el);
		return withChartTheme({
			tooltip: {
				trigger: "item",
				formatter: (p: any) =>
					tooltipText(p.dataType === "edge" ? `${p.data.source} → ${p.data.target}` : p.name, [write(p.value)]),
			},
			legend: { show: false },
			series: [
				{
					type: "sankey",
					left: 12,
					// Room for the names after the last column, about 7px a letter.
					right: Math.min(140, names.reduce((w, n) => Math.max(w, n.length), 0) * 7 + 12),
					top: 12,
					bottom: 12,
					nodeGap: 10,
					nodeWidth: 14,
					draggable: false,
					emphasis: { focus: "adjacency" },
					blur: { itemStyle: { opacity: 0.4 }, lineStyle: { opacity: 0.12 }, label: { opacity: 0.6 } },
					lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.35 },
					label: { color: t.textPrimary, fontFamily: t.fontSans, fontSize: 12 },
					data: names.map((n) => ({ name: n, itemStyle: { color: colors[n] } })),
					links,
				},
			],
		}, scope.el);
	});
	const name = $derived(label ?? msg().charts.sankey);
	const table = $derived({
		head: [msg().charts.source, msg().charts.target, msg().charts.flow],
		rows: links.map((l) => [l.source, l.target, write(l.value)]),
	});
</script>

<ChartFrame {...rest} {option} {name} {table} {height} class={className} {status} {emptyLabel} />
