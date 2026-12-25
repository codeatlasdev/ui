// What `useTableState` keeps in the URL.

import type { Updater } from "@tanstack/svelte-table";
import { historyUrl, type UrlAdapter } from "../../utils/url-adapter.svelte.js";
import { type UrlParam, urlParam } from "../../utils/url-state-codec.js";

/** What an older URL said, in the table's terms. */
export interface TableUrlValues<F extends string> {
	page?: number;
	pageSize?: number;
	sortBy?: string;
	sortDesc?: boolean;
	search?: string;
	filters?: Partial<Record<F, string[]>>;
}

export interface TableStateOptions<F extends string> {
	/** Column the list is sorted by when the URL names none. */
	sort?: string;
	/** Direction of that default (false: ascending). */
	desc?: boolean;
	pageSize?: number;
	/** Keys of the facet filters; each is a URL param of its own. */
	filters?: readonly F[];
	/** Your own URL names: `{ search: "q" }`. A filter's param is its key. */
	params?: Partial<Record<"page" | "pageSize" | "sortBy" | "sortDesc" | "search", string>>;
	/** `kitUrl` in SvelteKit, so `load` sees the params. */
	adapter?: UrlAdapter;
	/**
	 * Links saved before this screen used `useTableState`: when the URL has one of `params`, `read` says
	 * what they meant. They are dropped on the next change; a URL the table wrote is never read this way.
	 */
	legacy?: { params: readonly string[]; read: (params: URLSearchParams) => TableUrlValues<F> };
}

/** The adapter the state reads through: an old URL reads as today's. */
export function tableAdapter<F extends string>({
	adapter = historyUrl,
	legacy,
}: TableStateOptions<F>): UrlAdapter {
	if (!legacy) return adapter;
	// Today's URLs may reuse an old name (`search`): what this table wrote is read as it is, back and forward too.
	const written = new Set<string>();
	return {
		navigate(url, options) {
			written.add(url.search);
			return adapter.navigate(url, options);
		},
		url() {
			const url = adapter.url();
			if (written.has(url.search) || !legacy.params.some((name) => url.searchParams.has(name)))
				return url;
			let old: TableUrlValues<F> = {};
			try {
				old = legacy.read(url.searchParams);
			} catch {
				// A hand-edited or cut link: the screen opens without it.
			}
			const next = new URL(url);
			for (const name of legacy.params) next.searchParams.delete(name);
			const { filters, ...rest } = old;
			for (const [key, value] of Object.entries({ ...rest, ...filters })) {
				if (value === undefined || next.searchParams.has(key)) continue;
				const raw = Array.isArray(value) ? urlParam.list(key).serialize(value) : String(value);
				next.searchParams.set(key, raw ?? "");
			}
			return next;
		},
	};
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
	params: p = {},
}: TableStateOptions<F>) {
	return {
		page: urlParam.int(p.page ?? "page", 0, { min: 0 }),
		pageSize: urlParam.int(p.pageSize ?? "pageSize", pageSize, { min: 1 }),
		sortBy: urlParam.text(p.sortBy ?? "sortBy", sort, { replace: false }),
		sortDesc: urlParam.choice(p.sortDesc ?? "sortDesc", ["true", "false"], desc ? "true" : "false"),
		search: urlParam.text(p.search ?? "search"),
		...(Object.fromEntries(filters.map((key) => [`f:${key}`, urlParam.list(key)])) as Record<
			`f:${string}`,
			UrlParam<string[]>
		>),
	};
}
