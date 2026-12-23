// What a DataTable shows while its rows are fetched.

import type { RowData } from "@tanstack/svelte-table";

/** The flags of a query library's result (TanStack Query and the like). */
export interface DataTableQuery {
	isPending: boolean;
	isFetching: boolean;
	isPlaceholderData?: boolean;
	isError?: boolean;
	refetch?: () => unknown;
}

interface LoadingProps<TData> {
	query?: DataTableQuery;
	loading?: boolean;
	refreshing?: boolean;
	isLoading?: boolean;
	/** Rows on screen. */
	shown: number;
}

/** Rows on screen are never dimmed: a background fetch only draws the line. `get` is read on every access. */
export function createLoading<TData extends RowData>(get: () => LoadingProps<TData>) {
	const waiting = $derived.by(() => {
		const p = get();
		return !!(p.loading ?? p.query?.isPending ?? p.isLoading);
	});
	const pending = $derived(waiting && get().shown === 0);
	/** Old rows standing in for the page or sort that was asked for. */
	const stale = $derived.by(() => {
		const p = get();
		return p.shown > 0 && !!(p.loading || p.query?.isPlaceholderData);
	});
	const working = $derived.by(() => {
		const p = get();
		return p.shown > 0 && (stale || !!(p.refreshing ?? p.query?.isFetching ?? p.isLoading));
	});
	return {
		/** The rows asked for are not here yet. */
		get waiting() {
			return waiting;
		},
		/** Nothing to show while waiting: skeleton rows. */
		get pending() {
			return pending;
		},
		get stale() {
			return stale;
		},
		/** Draws the progress line. */
		get working() {
			return working;
		},
		/** `aria-busy` of the rows. */
		get busy() {
			return pending || stale ? ("true" as const) : undefined;
		},
	};
}
