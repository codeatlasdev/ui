// Simple mode (no controlled props): the table searches and sorts `data` itself.

import type { SortingState } from "@tanstack/svelte-table";

const value = (row: unknown, id: string) => String((row as Record<string, unknown>)[id] ?? "");

export function searchAndSort<TData>(
	data: TData[],
	filter: string,
	sorting: SortingState,
	rowId?: (row: TData) => string
): TData[] {
	const q = filter.trim().toLowerCase();
	const rows = q
		? data.filter((row) =>
				Object.values(row as Record<string, unknown>).some(
					(v) => v != null && String(v).toLowerCase().includes(q)
				)
			)
		: data;
	if (!sorting.length) return rows;
	const { id, desc } = sorting[0];
	return [...rows].sort((a, b) => {
		const by = value(a, id).localeCompare(value(b, id));
		// Ties keep one order however `data` arrives.
		if (!by && rowId) return rowId(a).localeCompare(rowId(b));
		return desc ? -by : by;
	});
}
