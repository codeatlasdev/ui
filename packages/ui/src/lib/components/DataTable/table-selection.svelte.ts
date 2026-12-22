// Row selection of a DataTable: a list of `rowId`s, so it survives paging, sorting and filtering.

import { untrack } from "svelte";
import { announce } from "../../utils/announce.js";

export interface SelectionOptions {
	/** False for a table that did not ask for selection: nothing is read or announced. */
	enabled: () => boolean;
	ids: () => readonly string[];
	set: (ids: string[]) => void;
	/** Rows of the current page: what the header checkbox selects. */
	page: () => readonly string[];
	/** Every id the table holds, or null when it cannot know them (server paging, loading). */
	all: () => readonly string[] | null;
	/** What is announced when the count changes. */
	message: (count: number) => string;
}

export function createSelection(o: SelectionOptions) {
	const set = $derived(new Set(o.enabled() ? o.ids() : []));
	const onPage = $derived(set.size ? o.page().filter((id) => set.has(id)).length : 0);
	const full = $derived(onPage > 0 && onPage === o.page().length);

	const ids = $derived([...set]);

	// A row that was in the data and left it (deleted) leaves the selection. An id selected before its
	// row arrives stays.
	let known = new Set<string>();
	$effect(() => {
		const all = o.enabled() ? o.all() : null;
		if (!all) return;
		const now = new Set(all);
		const before = known;
		known = now;
		untrack(() => {
			const ids = o.ids();
			const kept = ids.filter((id) => now.has(id) || !before.has(id));
			if (kept.length < ids.length) o.set(kept);
		});
	});

	let said = untrack(() => set.size);
	$effect(() => {
		const n = set.size;
		if (n === said) return;
		said = n;
		untrack(() => announce(o.message(n)));
	});

	return {
		get ids() {
			return ids;
		},
		has: (id: string) => set.has(id),
		/** The header checkbox: every row of the page, or only some. */
		get full() {
			return full;
		},
		get partial() {
			return onPage > 0 && !full;
		},
		toggle(id: string, on: boolean) {
			o.set(on ? [...set, id] : [...set].filter((other) => other !== id));
		},
		togglePage(on: boolean) {
			const page = new Set(o.page());
			o.set(on ? [...new Set([...set, ...page])] : [...set].filter((id) => !page.has(id)));
		},
		clear: () => o.set([]),
	};
}
