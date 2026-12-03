<script lang="ts">
	import IconButton from "../Button/IconButton.svelte";
	import Checkbox from "../Checkbox/Checkbox.svelte";
	import Chip from "../Chip/Chip.svelte";
	import SimpleTable from "./Table.svelte";

	let { scroll = "x", multi = true, hoverActions = false, check = false, actions = true }: { scroll?: "x" | "none"; multi?: boolean; hoverActions?: boolean; check?: boolean; actions?: boolean } = $props();
</script>

<div class="frame">
	<SimpleTable responsive="cards" {scroll}>
		<thead>
			<tr>
				{#if check}<th class="ca-col-check"><span class="ca-sr-only">Select</span></th>{/if}
				<th scope="col">Endpoint</th>
				<th scope="col">Events</th>
				<th scope="col">Attempts</th>
				{#if actions}<th scope="col"><span class="ca-sr-only">Actions</span></th>{/if}
			</tr>
		</thead>
		<tbody>
			<tr>
				{#if check}<td class="ca-col-check"><Checkbox aria-label="Select orders hook" /></td>{/if}
				<td>https://hooks.example.com/orders</td>
				<td data-cell={multi ? "multi" : undefined}>
					<div class="chips">
						<Chip label="order.paid" /><Chip label="order.sent" /><Chip label="refund" /><Chip label="+2" />
					</div>
				</td>
				<td>3</td>
				{#if actions}
				<td>
					<div class={hoverActions ? "ca-row-actions" : undefined}>
						<IconButton aria-label="Edit" variant="ghost">E</IconButton>
						<IconButton aria-label="Delete" variant="ghost">D</IconButton>
					</div>
				</td>
				{/if}
			</tr>
		</tbody>
	</SimpleTable>
</div>

<style>
	.frame { width: 360px; }
	.chips { display: flex; flex-wrap: wrap; gap: 4px; }
</style>
