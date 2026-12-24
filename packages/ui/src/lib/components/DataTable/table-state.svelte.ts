// The state of a server-paged DataTable, in the URL.
import type { PaginationState, SortingState, Updater } from "@tanstack/svelte-table";
import { untrack } from "svelte";
import { Debounced } from "../../state/timed.svelte.js";
import { useUrlState } from "../../utils/url-state.svelte.js";
import { next, tableAdapter, type TableStateOptions, tableSchema } from "./table-state-schema.js";
/**
 * Page, page size, sort, search and filters of a server-paged `DataTable`, kept in the URL (`page`,
 * `pageSize`, `sortBy`, `sortDesc`, `search` and one param per filter). Spread `props` on the table and
 * send `input` to the query. A new sort, search or filter returns to the first page. Call it during
 * component init.
 * ```svelte
 * const table = useTableState({ sort: "createdAt", desc: true, filters: ["status"] });
 * <DataTable {...table.props} {columns} data={rows} {total} />
 * ```
 */
export function useTableState<const F extends string = never>(options: TableStateOptions<F> = {}) {
	const { sort = "", desc = false, filters = [] } = options;
	const url = useUrlState(tableSchema(options), { adapter: tableAdapter(options) });
	const search = url.field("search");
	const settled = new Debounced(() => search.value, 300);
	const pagination = $derived<PaginationState>({
		pageIndex: url.values.page,
		pageSize: url.values.pageSize,
	});
	const sorting = $derived<SortingState>(
		url.values.sortBy ? [{ id: url.values.sortBy, desc: url.values.sortDesc === "true" }] : []
	);
	const selected = (key: F): string[] =>
		(url.values as Record<string, unknown>)[`f:${key}`] as string[];
	const filtered = () => filters.some((key) => selected(key).length > 0);
	const setFilter = (key: F, values: string[]) => url.set({ [`f:${key}`]: values, page: 0 });
	const clearFilters = () =>
		url.set({ ...Object.fromEntries(filters.map((key) => [`f:${key}`, []])), page: 0 });
	const onSearch = (value: string) => {
		search.value = value;
		if (untrack(() => url.values.page)) url.set({ page: 0 });
	};
	const onPagination = (updater: Updater<PaginationState>, meta?: { replace: true }) => {
		const to = next(updater, pagination);
		url.set({ page: to.pageIndex, pageSize: to.pageSize }, meta);
	};
	const onSorting = (updater: Updater<SortingState>) => {
		const [to = { id: sort, desc }] = next(updater, sorting);
		url.set({ page: 0, sortBy: to.id, sortDesc: to.desc ? "true" : "false" });
	};

	return {
		/** The controlled props of `DataTable`. */
		get props() {
			return {
				globalFilter: search.value,
				onGlobalFilterChange: onSearch,
				pagination,
				onPaginationChange: onPagination,
				sorting,
				onSortingChange: onSorting,
				hasActiveFilters: filtered(),
				onClearFilters: filters.length ? clearFilters : undefined,
			};
		},
		/** What to send to the server. `search` follows the field 300 ms after typing stops. */
		get input() {
			return {
				page: pagination.pageIndex,
				pageSize: pagination.pageSize,
				sortBy: sorting[0]?.id,
				sortOrder: (sorting[0]?.desc ? "desc" : "asc") as "asc" | "desc",
				search: settled.current || undefined,
				filters: Object.fromEntries(
					filters.filter((k) => selected(k).length).map((k) => [k, selected(k)])
				) as Partial<Record<F, string[]>>,
			};
		},
		/** Selected values of a filter, for `DataTableFacetedFilter`. */
		filter: selected,
		setFilter,
		clearFilters,
	};
}
