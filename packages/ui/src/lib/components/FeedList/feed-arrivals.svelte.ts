// FeedList's buffer: the keys at the head of `items` that were never shown are arrivals. They are held while the
// reader is away from the top, and each batch is announced once.
import { onDestroy, untrack } from "svelte";

type Key = string | number;

export function feedArrivals<T>(opts: {
	items: () => readonly T[];
	getKey: (row: T) => Key;
	/** Read when items land: keep them back. */
	hold: () => boolean;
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
			const arrived: Key[] = [];
			for (const row of rows) {
				const key = opts.getKey(row);
				if (seen.has(key)) break;
				arrived.push(key);
			}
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
			if (hold) for (const key of arrived) next.add(key);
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
