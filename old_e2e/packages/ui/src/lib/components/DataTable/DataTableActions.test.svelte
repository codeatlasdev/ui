<script lang="ts">
	import { renderComponent } from "@tanstack/svelte-table";
	import Switch from "../Switch/Switch.svelte";
	import DataTable from "./DataTable.svelte";
	import type { DataTableDensity } from "./table-persist.js";
	import { type CaColumnMeta, createCaColumnHelper, type DataTableRowAction } from "./table-hook.svelte.js";

	interface Task {
		id: string;
		title: string;
		owner: string;
		status: string;
		flag: boolean;
		[field: string]: string | boolean;
	}

	let {
		rows = 4,
		/** Extra `meta` columns after Owner, Status and the switch: Field 1..n. */
		fields = 0,
		/** Role of the Owner column. */
		ownerRole = "subtitle",
		/** Adds a column with `mobile: "hidden"`. */
		secret = false,
		actionsFor,
		onFlag,
		density = $bindable<DataTableDensity | undefined>(undefined),
		...rest
	}: {
		rows?: number;
		fields?: number;
		ownerRole?: CaColumnMeta["mobile"];
		secret?: boolean;
		actionsFor?: (t: Task) => DataTableRowAction[];
		onFlag?: (title: string, checked: boolean) => void;
		density?: DataTableDensity;
		[key: string]: unknown;
	} = $props();

	// svelte-ignore state_referenced_locally
	const data: Task[] = Array.from({ length: rows }, (_, i) => ({
		id: `t${i + 1}`,
		title: `Task ${i + 1}`,
		owner: `Owner ${i + 1}`,
		status: i % 2 ? "Done" : "Open",
		flag: false,
		...Object.fromEntries(
			Array.from({ length: fields }, (_, k) => [`f${k + 1}`, `F${k + 1}-r${i + 1} ${"long ".repeat(12)}`])
		),
	}));

	const col = createCaColumnHelper<Task>();
	const columns = $derived(
		col.columns([
			col.accessor("title", { header: "Title", meta: { label: "Title", mobile: "title" } }),
			col.accessor("owner", { header: "Owner", meta: { label: "Owner", mobile: ownerRole } }),
			col.accessor("status", { header: "Status", meta: { label: "Status" } }),
			col.display({
				id: "flag",
				header: "Flagged",
				meta: { label: "Flagged", mobile: "meta" },
				cell: ({ row }) =>
					renderComponent(Switch, {
						checked: row.original.flag,
						"aria-label": `Flag ${row.original.title}`,
						onchange: (v: boolean) => onFlag?.(row.original.title, v),
					}),
			}),
			...Array.from({ length: fields }, (_, k) =>
				col.accessor(`f${k + 1}`, { header: `Field ${k + 1}`, meta: { label: `Field ${k + 1}` } })
			),
			...(secret
				? [col.accessor("id", { header: "Secret id", meta: { label: "Secret id", mobile: "hidden" } })]
				: []),
		])
	);
</script>

<DataTable
	{columns}
	{data}
	rowId={(t) => t.id}
	pageSize={100}
	rowActions={actionsFor}
	bind:density
	{...rest}
/>
