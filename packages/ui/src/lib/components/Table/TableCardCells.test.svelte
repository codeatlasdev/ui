<script lang="ts">
	import IconButton from "../Button/IconButton.svelte";
	import Chip from "../Chip/Chip.svelte";
	import SimpleTable from "./Table.svelte";

	let { scroll = "x", multi = true }: { scroll?: "x" | "none"; multi?: boolean } = $props();
</script>

<div class="frame">
	<SimpleTable responsive="cards" {scroll}>
		<thead>
			<tr>
				<th scope="col">Endpoint</th>
				<th scope="col">Events</th>
				<th scope="col">Attempts</th>
				<th scope="col"><span class="ca-sr-only">Actions</span></th>
			</tr>
		</thead>
		<tbody>
			<tr>
				<td>https://hooks.example.com/orders</td>
				<td data-cell={multi ? "multi" : undefined}>
					<div class="chips">
						<Chip label="order.paid" /><Chip label="order.sent" /><Chip label="refund" /><Chip label="+2" />
					</div>
				</td>
				<td>3</td>
				<td>
					<IconButton aria-label="Edit" variant="ghost">E</IconButton>
					<IconButton aria-label="Delete" variant="ghost">D</IconButton>
				</td>
			</tr>
		</tbody>
	</SimpleTable>
</div>

<style>
	.frame { width: 360px; }
	.chips { display: flex; flex-wrap: wrap; gap: 4px; }
</style>
