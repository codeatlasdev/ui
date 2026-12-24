// Only the newest turns are mounted: a long thread opens and streams as fast as a short one.
import { untrack } from "svelte";

const PAGE = 40;

/** Call at component init. */
export function useTurnWindow(thread: () => string, total: () => number) {
	let limit = $state(PAGE);
	$effect(() => {
		thread();
		untrack(() => (limit = PAGE));
	});
	const hidden = $derived(Math.max(0, total() - limit));
	return {
		get hidden() {
			return hidden;
		},
		more: () => void (limit += PAGE),
		/** Mounts from turn `index` on, for a jump to it. */
		reach(index: number) {
			if (index < hidden) limit = total() - index;
		},
	};
}
