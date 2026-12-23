// What `useTableState` keeps in the URL.

import type { Updater } from "@tanstack/svelte-table";
import type { UrlAdapter } from "../../utils/url-adapter.svelte.js";
import { type UrlParam, urlParam } from "../../utils/url-state-codec.js";

export interface TableStateOptions<F extends string> {
	/** Column the list is sorted by when the URL names none. */
	sort?: string;
	/** Direction of that default (false: ascending). */
	desc?: boolean;
	pageSize?: number;
	/** Keys of the facet filters; each is a URL param of its own. */
	filters?: readonly F[];
	/** `kitUrl` in SvelteKit, so `load` sees the params. */
	adapter?: UrlAdapter;
}

/** A TanStack updater applied to what it updates. */
export const next = <T>(updater: Updater<T>, old: T): T =>
	typeof updater === "function" ? (updater as (v: T) => T)(old) : updater;

/** One URL param per piece of state; a filter's is named by its key. */
export function tableSchema<F extends string>({
	sort = "",
	desc = false,
	pageSize = 20,
	filters = [],
}: TableStateOptions<F>) {
	return {
		page: urlParam.int("page", 0, { min: 0 }),
		pageSize: urlParam.int("pageSize", pageSize, { min: 1 }),
		sortBy: urlParam.text("sortBy", sort, { replace: false }),
		sortDesc: urlParam.choice("sortDesc", ["true", "false"], desc ? "true" : "false"),
		search: urlParam.text("search"),
		...(Object.fromEntries(filters.map((key) => [`f:${key}`, urlParam.list(key)])) as Record<
			`f:${string}`,
			UrlParam<string[]>
		>),
	};
}
