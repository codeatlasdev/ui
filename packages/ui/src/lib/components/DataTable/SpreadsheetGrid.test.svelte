<script lang="ts">
	import SpreadsheetGrid, {
		type SpreadsheetChange,
		type SpreadsheetColumn,
		type SpreadsheetRow,
	} from "./SpreadsheetGrid.svelte";

	let {
		onchange,
		readonly = false,
		...rest
	}: {
		onchange?: (changes: SpreadsheetChange[]) => void;
		readonly?: boolean;
		[key: string]: unknown;
	} = $props();

	const columns: SpreadsheetColumn[] = [
		{ id: "name", header: "Product" },
		{ id: "price", header: "Price", type: "number" },
		{ id: "stock", header: "Stock", type: "number" },
		{ id: "sku", header: "SKU", readonly: true },
	];
	let rows = $state<SpreadsheetRow[]>([
		{ name: "Ribbon", price: 10, stock: 4, sku: "R-1" },
		{ name: "Paper", price: 20, stock: 8, sku: "P-1" },
		{ name: "Ink", price: 30, stock: 2, sku: "I-1" },
	]);

	function apply(changes: SpreadsheetChange[]) {
		for (const c of changes) rows[c.row][c.column] = c.value;
		onchange?.(changes);
	}
</script>

<SpreadsheetGrid label="Price table" {columns} {rows} onChange={apply} {readonly} {...rest} />
