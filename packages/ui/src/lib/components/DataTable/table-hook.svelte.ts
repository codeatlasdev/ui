/**
 * @codeatlas/ui: DataTable shared table hook
 *
 * Usage in every column file:
 *   import type { CaColumnDef } from '@codeatlas/ui'
 *
 * Usage in every table component:
 *   import { createCaTable, createCaColumnHelper } from '@codeatlas/ui'
 */

import {
	type Column,
	type ColumnDef,
	columnFilteringFeature,
	columnSizingFeature,
	columnVisibilityFeature,
	createTableHook,
	globalFilteringFeature,
	type RowData,
	rowPaginationFeature,
	rowSortingFeature,
	type SvelteTable,
	tableFeatures,
} from "@tanstack/svelte-table";
import type { IconComponent } from "../../types.js";

// ── Column meta ────────────────────────────────────────────────────────────────
export interface CaColumnMeta {
	/** Human-readable label shown in the column-visibility toggle. */
	label?: string;
	/** Shows a resize handle on the header (pointer, touch and keyboard). Uses the column's `size`, `minSize` and `maxSize`. */
	resizable?: boolean;
	/**
	 * What the column is in the card a row becomes below `md`: `title` (the card's heading; default for the first column),
	 * `subtitle` (a line under it), `meta` (a labelled value; default for every other column) or `hidden` (left out).
	 * Metas beyond the first three move into a "more" disclosure on the card: no column is ever dropped but `hidden`.
	 */
	mobile?: "title" | "subtitle" | "meta" | "hidden";
	/** With `onCellEdit` on the table, the cell is edited in place: a button (Enter, Space or click) swaps its text for an input of this type. The column's `cell` should render plain text. Phone cards are read-only. */
	editable?: "text" | "number";
}

// ── Shared feature set ─────────────────────────────────────────────────────────
// Declared once, stable reference, never recreate inside a component.
/** The table feature set shared by every `createCaTable`: column filtering, column sizing, column visibility, global filtering, row pagination and row sorting. Declared once; never recreate it inside a component. */
export const caTableFeatures = tableFeatures({
	columnFilteringFeature,
	columnMeta: {} as CaColumnMeta,
	columnSizingFeature,
	columnVisibilityFeature,
	globalFilteringFeature,
	rowPaginationFeature,
	rowSortingFeature,
});

// ── App table hook ─────────────────────────────────────────────────────────────
/**
 * TanStack table factory (`createCaTable`) and typed column-definition helper
 * (`createCaColumnHelper`), both pre-bound to `caTableFeatures`.
 */
export const { createAppTable: createCaTable, createAppColumnHelper: createCaColumnHelper } =
	createTableHook({ features: caTableFeatures });

// ── Type aliases ───────────────────────────────────────────────────────────────
export type CaTableFeatures = typeof caTableFeatures;

/** Use instead of raw `ColumnDef` in every `-columns.ts` file. */
export type CaColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<
	CaTableFeatures,
	TData,
	TValue
>;

/** Use when a component receives a table instance. */
export type CaTable<TData extends RowData> = SvelteTable<CaTableFeatures, TData>;

/** Use in column-header components. */
export type CaColumn<TData extends RowData, TValue = unknown> = Column<
	CaTableFeatures,
	TData,
	TValue
>;

/** A row move reported by `DataTable`'s `onReorder`: `from` and `to` are positions inside a group (`group` is undefined without `groupBy`). */
export interface DataTableReorderEvent {
	id: string;
	from: { group?: string; index: number };
	to: { group?: string; index: number };
}

/** A cell edit reported by `DataTable`'s `onCellEdit`: apply it to `data` yourself. */
export interface DataTableCellEdit<TData> {
	row: TData;
	/** `rowId(row)`, or the row's index without `rowId`. */
	rowId: string;
	/** Id of the column. */
	column: string;
	/** What was typed: text as it is; a number, or null when a number cell was emptied. */
	value: string | number | null;
	/** What the cell held. */
	previous: unknown;
}

/** One action of a row, from `DataTable`'s `rowActions`. */
export interface DataTableRowAction {
	label: string;
	icon?: IconComponent;
	/** Also a shortcut next to the menu: on row hover and keyboard focus in the table, always on a card. */
	primary?: boolean;
	destructive?: boolean;
	/** Leaves the action out of the menu and the shortcuts (the user may not do it on this row). */
	hidden?: boolean;
	/** Asks first, in one dialog shared by the whole table; cancelling runs nothing. */
	confirm?: { title: string; description: string; confirmLabel?: string };
	onSelect: () => void | Promise<void>;
}
