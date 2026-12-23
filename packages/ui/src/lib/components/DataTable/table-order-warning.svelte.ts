// Development only: rows that trade places between two answers to the same question.

import type { PaginationState, SortingState } from "@tanstack/svelte-table";
import { DEV } from "esm-env";
import { devWarn } from "../../utils/dev-warn.js";

interface Asked<TData> {
	data: TData[];
	/** The server orders these rows (controlled mode). */
	server: boolean;
	rowId?: (row: TData) => string;
	sorting: SortingState;
	pagination: PaginationState;
	filter: string;
	stale: boolean;
}

/**
 * Development only: the same rows in another order for the same sort, page and search mean the server's
 * ORDER BY has ties. Call it at component init.
 */
export function warnReorder<TData>(get: () => Asked<TData>) {
	if (!DEV) return;
	let asked = "";
	let seen: { data: TData[]; ids: string[] | null } | undefined;
	$effect(() => {
		const { data, server, rowId, sorting, pagination, filter, stale } = get();
		if (!server || !rowId) return;
		const key = JSON.stringify([sorting, pagination, filter]);
		if (key !== asked) {
			asked = key;
			// These rows may still be the old answer: compare from the next ones.
			seen = { data, ids: null };
			return;
		}
		if (seen?.data === data || stale) return;
		const ids = data.map(rowId);
		const before = seen?.ids;
		if (before && before.length === ids.length && before.some((id, i) => id !== ids[i])) {
			const now = new Set(ids);
			if (before.every((id) => now.has(id)))
				devWarn(
					"datatable-order",
					`DataTable: the same ${ids.length} rows came back in a new order. Add a unique last key to the ORDER BY (for example id).`
				);
		}
		seen = { data, ids };
	});
}
