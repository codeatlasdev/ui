// Simple mode (no controlled props): the table searches and sorts `data` itself.

import type { SortingState } from "@tanstack/svelte-table";
import { foldText } from "../../utils/search.js";

/** The part of a column definition that says what its cells hold. */
interface ValueColumn<TData> {
	id?: string;
	header?: unknown;
	accessorKey?: PropertyKey;
	accessorFn?: (row: TData, index: number) => unknown;
	columns?: readonly ValueColumn<TData>[];
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** What TanStack's `row.getValue(id)` reads, taken from the definitions: the table instance only has the sorted rows. */
function accessorOf<TData>(
	columns: readonly ValueColumn<TData>[],
	id: string
): ValueColumn<TData>["accessorFn"] {
	for (const column of columns) {
		const nested = column.columns && accessorOf(column.columns, id);
		if (nested) return nested;
		const key = column.accessorKey === undefined ? undefined : String(column.accessorKey);
		if (id !== (column.id ?? key?.replaceAll(".", "_") ?? column.header)) continue;
		if (column.accessorFn) return column.accessorFn;
		if (key !== undefined)
			return (row) =>
				key.split(".").reduce<unknown>((v, k) => (v as Record<string, unknown> | null)?.[k], row);
	}
	return undefined;
}

/** Empty values (NaN too), then numbers and dates, then text: a column that mixes them keeps one order. */
function rank(value: unknown): number {
	if (value == null || value === "") return 0;
	if (typeof value !== "number" && typeof value !== "bigint" && !(value instanceof Date)) return 2;
	return Number.isNaN(Number(value)) ? 0 : 1;
}

function compare(a: unknown, b: unknown): number {
	const kind = rank(a);
	const by = kind - rank(b);
	if (by || kind === 0) return by;
	if (kind === 2) return collator.compare(String(a), String(b));
	const [x, y] = [a as number, b as number];
	return x < y ? -1 : x > y ? 1 : 0;
}

export function searchAndSort<TData>(
	data: TData[],
	filter: string,
	sorting: SortingState,
	columns: readonly ValueColumn<TData>[],
	rowId?: (row: TData) => string
): TData[] {
	const q = foldText(filter.trim());
	const rows = q
		? data.filter((row) =>
				Object.values(row as Record<string, unknown>).some(
					(v) => v != null && foldText(String(v)).includes(q)
				)
			)
		: data;
	if (!sorting.length) return rows;
	const { id, desc } = sorting[0];
	const read = accessorOf(columns, id);
	if (!read) return rows;
	return rows
		.map((row, i) => ({ row, value: read(row, i) }))
		.sort((a, b) => {
			const by = compare(a.value, b.value);
			// Ties keep one order however `data` arrives.
			if (!by && rowId) return rowId(a.row).localeCompare(rowId(b.row));
			return desc ? -by : by;
		})
		.map(({ row }) => row);
}
