<script lang="ts">
	// ─── Internal: the text alternative of a canvas chart, hidden on screen ──────────────────────────────
	import { charts } from "../i18n/groups/charts.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import type { ChartTable } from "./types.js";

	let { name, table }: { name: string; table: ChartTable } = $props();
	const msg = useMessages(charts);
	const all = $derived(table.total ?? 0);
</script>

<!-- A table grows to its content whatever width it is given, so the hidden 1px box is around it. -->
<div class="ca-sr-only">
	<table>
		<caption>{all > table.rows.length ? msg().charts.firstRows(name, table.rows.length, all) : name}</caption>
		<thead>
			<tr>{#each table.head as h, i (i)}<th scope="col">{h}</th>{/each}</tr>
		</thead>
		<tbody>
			{#each table.rows as row, r (r)}
				<tr>
					{#each row as cell, c (c)}
						{#if c === 0}<th scope="row">{cell}</th>{:else}<td>{cell}</td>{/if}
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
