<script lang="ts">
	import DataTable from "./DataTable.svelte";
	import { createCaColumnHelper } from "./table-hook.svelte.js";

	interface Task {
		id: string;
		title: string;
		status: string;
		sprint: string;
	}

	let {
		rows = 5000,
		server = false,
		...rest
	}: {
		rows?: number;
		/** Controlled mode: one server page of 200 rows out of `rows`. */
		server?: boolean;
		[key: string]: unknown;
	} = $props();

	// svelte-ignore state_referenced_locally
	const all: Task[] = Array.from({ length: rows }, (_, i) => ({
		id: `t${i + 1}`,
		title: `Task ${i + 1}`,
		status: i % 2 ? "Done" : "Open",
		sprint: `Sprint ${Math.floor(i / 100) + 1}`,
	}));

	const col = createCaColumnHelper<Task>();
	const columns = col.columns([
		col.accessor("title", { header: "Title", meta: { label: "Title" } }),
		col.accessor("status", { header: "Status", meta: { label: "Status" } }),
	]);

	let pagination = $state({ pageIndex: 0, pageSize: 200 });
</script>

{#if server}
	<DataTable
		{columns}
		data={all.slice(0, 200)}
		total={rows}
		globalFilter=""
		onGlobalFilterChange={() => {}}
		{pagination}
		onPaginationChange={() => {}}
		sorting={[]}
		onSortingChange={() => {}}
		rowId={(t) => t.id}
		virtualize
		maxHeight="24rem"
		{...rest}
	/>
{:else}
	<DataTable
		{columns}
		data={all}
		rowId={(t) => t.id}
		pageSize={100}
		virtualize
		maxHeight="24rem"
		searchPlaceholder="Search tasks"
		{...rest}
	/>
{/if}
