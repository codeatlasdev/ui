// FeedList's buffer: keys never shown that sit above one already shown (a pinned item does not stop the count) are
// arrivals; older pages come after all of them. Arrivals are held while the reader is away from the top, and each
// batch is announced once.
import { onDestroy, untrack } from "svelte";

type Key = string | number;

export function feedArrivals<T>(opts: {
	items: () => readonly T[];
	getKey: (row: T) => Key;
	/** Read when items land: keep them back. */
	hold: () => boolean;
	/** Which arrivals may be kept back. */
	holds: (row: T) => boolean;
	announce: (count: number) => void;
	delay: () => number;
}) {
	let held = $state.raw<ReadonlySet<Key>>(new Set());
	// Keys that were ever on screen.
	const seen = new Set<Key>(untrack(() => opts.items().map(opts.getKey)));
	let pending = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		const rows = opts.items();
		untrack(() => {
			const hold = opts.hold();
			let end = rows.length;
			while (end > 0 && !seen.has(opts.getKey(rows[end - 1]))) end--;
			// Nothing shown before: the whole list is new (a first page, or a replaced one).
			const head = end ? rows.slice(0, end) : rows;
			const arrived = head.filter((row) => !seen.has(opts.getKey(row)));
			for (const row of rows) seen.add(opts.getKey(row));
			if (arrived.length) {
				pending += arrived.length;
				clearTimeout(timer);
				timer = setTimeout(() => {
					opts.announce(pending);
					pending = 0;
				}, opts.delay());
			}
			const gone = new Set(rows.map(opts.getKey));
			const next = new Set([...held].filter((k) => gone.has(k)));
			if (hold) for (const row of arrived) if (opts.holds(row)) next.add(opts.getKey(row));
			held = next;
		});
	});

	onDestroy(() => clearTimeout(timer));

	return {
		get held() {
			return held;
		},
		release() {
			if (held.size) held = new Set();
		},
	};
}
