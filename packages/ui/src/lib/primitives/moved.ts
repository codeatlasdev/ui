import { untrack } from "svelte";

/**
 * True once `get()` left its first value, and from then on. An enter animation is keyed on it, so content that is
 * open from the first render is there at full height instead of growing and pushing the page down.
 */
export function createMoved(get: () => boolean): () => boolean {
	const first = untrack(get);
	let moved = false;
	return () => (moved ||= get() !== first);
}
