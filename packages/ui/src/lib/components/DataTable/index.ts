// @codeatlasdev/ui/table: needs the optional peer `@tanstack/svelte-table`.
export type { PaginationState, RowData, SortingState, Updater } from "@tanstack/svelte-table";
export { default as DataTable } from "./DataTable.svelte";
export { default as DataTableColumnHeader } from "./DataTableColumnHeader.svelte";
export { default as DataTableColumnResize } from "./DataTableColumnResize.svelte";
export { default as DataTableColumnToggle } from "./DataTableColumnToggle.svelte";
export { default as DataTableFacetedFilter } from "./DataTableFacetedFilter.svelte";
export { default as DataTablePagination } from "./DataTablePagination.svelte";
export { default as DataTableToolbar } from "./DataTableToolbar.svelte";
export type {
	SpreadsheetChange,
	SpreadsheetColumn,
	SpreadsheetRow,
	SpreadsheetRowMarker,
	SpreadsheetStructureChange,
} from "./spreadsheet-types.js";
export type { SpreadsheetOverflowCell } from "./spreadsheet-paste.js";
export type { Bounds as SpreadsheetBounds } from "./spreadsheet-model.js";
export { default as SpreadsheetGrid } from "./SpreadsheetGrid.svelte";
export { default as Table } from "./Table.svelte";
export type { TableStateOptions, TableUrlValues } from "./table-state-schema.js";
export { useTableState } from "./table-state.svelte.js";
export type {
	CaColumn,
	CaColumnDef,
	CaColumnMeta,
	CaTable,
	CaTableFeatures,
	DataTableCellEdit,
	DataTableReorderEvent,
	DataTableRowAction,
} from "./table-hook.svelte.js";
export { caTableFeatures, createCaColumnHelper, createCaTable } from "./table-hook.svelte.js";
export type { DataTableDensity } from "./table-persist.js";
export type { DataTableQuery } from "./table-loading.svelte.js";
