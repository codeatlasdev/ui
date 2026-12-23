<script lang="ts">
	// Charts from the optional entry point: data in, nothing about colour, font or tooltip.
	import { Card } from "@codeatlasdev/ui";
	import { BarChart, HeatmapChart, LineChart, PieChart } from "@codeatlasdev/ui/charts";

	const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
	const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
	const hours = ["8h", "11h", "14h", "17h", "20h"];
	/** Orders by hour: a quiet morning, a lunch peak, an evening one on weekends. */
	const LOAD = [
		[4, 5, 4, 6, 8, 12, 9],
		[14, 15, 16, 15, 19, 24, 20],
		[9, 8, 10, 11, 14, 18, 16],
		[12, 13, 12, 15, 21, 22, 15],
		[18, 17, 20, 23, 31, 34, 22],
	];
	const cells = LOAD.flatMap((row, y) => row.map((v, x) => [x, y, v] as [number, number, number]));
</script>

<div class="charts">
	<Card title="Revenue and costs" headingLevel={3} class="charts__wide">
		<LineChart area height="280px" categories={months} valueFormatter={(v) => `$${v}k`} series={[{ name: "Revenue", data: [42, 48, 45, 58, 63, 61, 74, 82] }, { name: "Costs", data: [30, 31, 33, 36, 38, 41, 43, 46] }]} />
	</Card>
	<Card title="Where orders come from" headingLevel={3}>
		<PieChart donut height="280px" centerLabel={{ value: "1,284", label: "orders" }} data={[{ name: "App", value: 612 }, { name: "Site", value: 398 }, { name: "Phone", value: 171 }, { name: "Partners", value: 103 }]} />
	</Card>
	<Card title="New customers" headingLevel={3}>
		<BarChart stacked height="240px" categories={months.slice(2)} series={[{ name: "Referral", data: [12, 18, 15, 22, 26, 31] }, { name: "Search", data: [20, 24, 22, 28, 27, 35] }]} />
	</Card>
	<Card title="Busy hours" headingLevel={3} class="charts__wide">
		<HeatmapChart variant="matrix" height="240px" matrixData={cells} xCategories={days} yCategories={hours} tooltipFormatter={(v) => `${v} orders`} />
	</Card>
</div>

<style>
	.charts {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-5);
	}
	@media (min-width: 900px) {
		.charts {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.charts > :global(.charts__wide) {
			grid-column: span 2;
		}
	}
</style>
