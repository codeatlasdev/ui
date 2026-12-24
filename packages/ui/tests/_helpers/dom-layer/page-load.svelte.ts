/** What the fetch of a retry harness does: fails quietly, rejects, was already failed, or brings a row (three times). */
export type PageMode = "fail" | "reject" | "error" | "grow";

/** The state of a list whose next page may not arrive (#2816), for the harnesses of the lists that load pages. */
export function pageLoad(
	get: () => { mode: PageMode; onload: () => void },
	/** Where a new row lands: a feed grows at its end, a conversation at its start. */
	add: (items: number[]) => void
) {
	const items = $state([1, 2, 3, 4, 5]);
	let loadingMore = $state(false);
	return {
		items,
		get loadingMore() {
			return loadingMore;
		},
		get hasMore() {
			return get().mode !== "grow" || items.length < 8;
		},
		get loadError() {
			return get().mode === "error" ? new Error("500") : undefined;
		},
		async onloadmore() {
			get().onload();
			loadingMore = true;
			await new Promise((r) => setTimeout(r, 0));
			loadingMore = false;
			if (get().mode === "reject") throw new Error("500");
			if (get().mode === "grow") add(items);
		},
	};
}
