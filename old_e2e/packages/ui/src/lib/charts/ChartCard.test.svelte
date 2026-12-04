<script lang="ts">
	import { moneyAxis } from "./money-axis.js";
	import ChartCard from "./ChartCard.svelte";
	import LineChart from "./LineChart.svelte";
	import type { ComponentProps } from "svelte";

	let { series = [{ name: "Pix" }, { name: "Cartão" }], ...rest }: Partial<ComponentProps<typeof ChartCard>> = $props();
	const data = [
		{ name: "Pix", data: [50000, 150000, 90000] },
		{ name: "Cartão", data: [20000, 60000, 110000] },
	];
</script>

<ChartCard title="Receita" headingLevel={3} {series} {...rest}>
	<LineChart
		series={data}
		categories={["Jan", "Fev", "Mar"]}
		area
		axisFormatter={moneyAxis()}
		valueFormatter={(c) => `${c / 100} reais`}
	/>
</ChartCard>
