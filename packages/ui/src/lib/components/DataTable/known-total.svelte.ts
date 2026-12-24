import { untrack } from "svelte";

/**
 * The total to show, `undefined` while the first page of a server table loads: there is none yet, and "0 results" would
 * be a false answer, read out too (#2736). Once an answer came, a refresh keeps it, zero included. A first load that
 * failed is no answer either: the caller keeps `loading` true for it.
 */
export function knownTotal(total: () => number, loading: () => boolean | undefined) {
	let answered = $state(false);
	$effect(() => {
		if (!loading()) answered = true;
	});
	return () => (total() || answered || !loading() ? total() : undefined);
}

/** Where the page is, for `keepInRange`. `total` is `undefined` while it is not known. */
interface Paged {
	total: number | undefined;
	busy: boolean;
	pageIndex: number;
	pageSize: number;
}

/**
 * Rows removed or filtered away, or a stale link, leave the page past the end: an empty list that says there are no
 * records while there are (#2846). Move to the last page; total 0 and a load in flight are left alone.
 */
export function keepInRange(
	get: () => Paged,
	move: (page: { pageIndex: number; pageSize: number }) => void
) {
	$effect(() => {
		const { total, busy, pageIndex, pageSize } = get();
		if (busy || !total || pageSize <= 0) return;
		const last = Math.ceil(total / pageSize) - 1;
		if (pageIndex > last) untrack(() => move({ pageIndex: last, pageSize }));
	});
}
