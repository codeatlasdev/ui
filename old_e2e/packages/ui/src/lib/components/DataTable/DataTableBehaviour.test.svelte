<script lang="ts">
	import type { Snippet } from "svelte";
	import Button from "../Button/Button.svelte";
	import DataTable from "./DataTable.svelte";
	import { createCaColumnHelper } from "./table-hook.svelte.js";

	interface Task {
		id: string;
		title: string;
		status: string;
		notes: string;
	}

	let {
		rows = 60,
		wide = false,
		actions = false,
		clearable = false,
		empty,
		...rest
	}: {
		rows?: number;
		/** A long notes column makes the table wider than its region. */
		wide?: boolean;
		/** Passes `rowActionsCell` (an Edit button per row). */
		actions?: boolean;
		/** Passes `onClearFilters`, which also drops the facet below. */
		clearable?: boolean;
		empty?: Snippet;
		[key: string]: unknown;
	} = $props();

	// svelte-ignore state_referenced_locally
	const all: Task[] = Array.from({ length: rows }, (_, i) => ({
		id: `t${i + 1}`,
		title: `Task ${i + 1}`,
		status: i % 2 ? "Done" : "Open",
		notes: "A long note that keeps this column wider than the region ".repeat(12),
	}));

	let onlyDone = $state(false);
	const data = $derived(onlyDone ? all.filter((t) => t.status === "Done") : all);

	const col = createCaColumnHelper<Task>();
	const columns = $derived(
		col.columns([
			col.accessor("title", { header: "Title", meta: { label: "Title" } }),
			col.accessor("status", { header: "Status", meta: { label: "Status" } }),
			...(wide ? [col.accessor("notes", { header: "Notes", meta: { label: "Notes" } })] : []),
		])
	);
</script>

{#snippet editButton(row: Task)}
	<Button size="sm" variant="outlined" aria-label={`Edit ${row.title}`}>Edit</Button>
{/snippet}

<output data-facet>{onlyDone ? "facet on" : "facet off"}</output>
<DataTable
	{columns}
	{data}
	rowId={(t) => t.id}
	pageSize={100}
	searchPlaceholder="Search tasks"
	rowActionsCell={actions ? editButton : undefined}
	hasActiveFilters={onlyDone}
	onClearFilters={clearable ? () => (onlyDone = false) : undefined}
	emptyState={empty}
	{...rest}
>
	<button type="button" onclick={() => (onlyDone = !onlyDone)}>Only done</button>
</DataTable>
