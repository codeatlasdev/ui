<script lang="ts">
	// ─── TreemapChart: a tree of values as nested tiles, with a table for assistive tech ─────────────────
	import type { ComponentProps, Snippet } from "svelte";
	import type { EChartsOption } from "echarts";
	import { charts } from "../i18n/groups/charts.js";
	import { useLocale, useMessages } from "../i18n/state.svelte.js";
	import ChartFrame from "./ChartFrame.svelte";
	import { chartStatus } from "./option.js";
	import { readableOn } from "../utils/css-color.js";
	import { chartPalette } from "./palette.js";
	import { resolveColor } from "./resolve-colors.js";
	import { treemapLeaves } from "./shapes.js";
	import { withChartTheme } from "./theme.js";
	import { chartTokens, useChartScope } from "./tokens.js";
	import type { TreemapNode } from "./types.js";
	import { numberWriter } from "../utils/format.js";

	/** Other attributes go to the root `<ChartFrame>`, which forwards them to its element. */
	interface Props extends Omit<ComponentProps<typeof ChartFrame>, "data" | "label" | "valueFormatter" | "height" | "class" | "empty" | "emptyLabel" | "loading" | "option" | "name" | "table" | "status" | "children"> {
		/** The top level of the tree. A node with `children` is worth their sum; a leaf needs a `value`. */
		data: TreemapNode[];
		/** Accessible name of the chart. Default: "Treemap". */
		label?: string;
		/** How a value is written in the tooltip and the table. Default: the locale's number format. */
		valueFormatter?: (value: number) => string;
		height?: string;
		class?: string;
		/** No data yet: a baseline and a line of text in the same box (`emptyState` puts your own there). A chart with no tiles is empty without it. */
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
	const status = $derived(chartStatus(loading, empty, treemapLeaves(data).length > 0));
	const scope = useChartScope();
	const palette = $derived(chartPalette(scope.el));

	/** Every tile gets a hex colour (its own, its parent's, or the palette's by top-level position) and a legible label. */
	function paint(nodes: TreemapNode[], inherited: string | undefined): object[] {
		return nodes.map((n, i) => {
			const color = n.color ?? inherited ?? palette[i % palette.length];
			return {
				name: n.name,
				...(n.children?.length ? { children: paint(n.children, color) } : { value: Math.max(0, n.value ?? 0) }),
				itemStyle: { color },
				label: { color: readableOn(resolveColor(color, scope.el)) },
			};
		});
	}
	const option = $derived<EChartsOption>(
		withChartTheme({
			tooltip: { trigger: "item", valueFormatter: (v) => write(v as number) },
			legend: { show: false },
			series: [
				{
					type: "treemap",
					roam: false,
					nodeClick: false,
					breadcrumb: { show: false },
					left: 0,
					right: 0,
					top: 0,
					bottom: 0,
					itemStyle: { borderColor: chartTokens(scope.el).glassBg, borderWidth: 1, gapWidth: 2, borderRadius: 4 },
					label: { show: true, fontFamily: chartTokens(scope.el).fontSans, fontSize: 12 },
					data: paint(data, undefined),
				},
			],
		}, scope.el),
	);
	const name = $derived(label ?? msg().charts.treemap);
	const table = $derived({
		head: [msg().charts.item, msg().charts.value, msg().charts.share],
		rows: treemapLeaves(data).map((r) => [r.path, write(r.value), `${r.share}%`]),
	});
</script>

<ChartFrame {...rest} {option} {name} {table} {height} class={className} {status} {emptyLabel} />
