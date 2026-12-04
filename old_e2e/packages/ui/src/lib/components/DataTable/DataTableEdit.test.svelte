<script lang="ts">
	import DataTable from "./DataTable.svelte";
	import { createCaColumnHelper, type DataTableCellEdit } from "./table-hook.svelte.js";

	interface Item {
		id: string;
		title: string;
		qty: number;
		status: string;
	}

	let {
		onCellEdit,
		...rest
	}: {
		onCellEdit?: (e: DataTableCellEdit<Item>) => void | string | Promise<void | string>;
		[key: string]: unknown;
	} = $props();

	const data: Item[] = [
		{ id: "a", title: "Task 1", qty: 3, status: "Open" },
		{ id: "b", title: "Task 2", qty: 5, status: "Done" },
	];

	const col = createCaColumnHelper<Item>();
	const columns = col.columns([
		col.accessor("title", { header: "Title", meta: { label: "Title", editable: "text" } }),
		col.accessor("qty", { header: "Qty", meta: { label: "Qty", editable: "number" } }),
		col.accessor("status", { header: "Status", meta: { label: "Status" } }),
	]);
</script>

<DataTable {columns} {data} rowId={(t) => t.id} {onCellEdit} {...rest} />
