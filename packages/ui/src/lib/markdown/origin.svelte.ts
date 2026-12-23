import { onMount } from "svelte";

/**
 * `location.origin`, read after mount: a server render has none, and the first client render must match
 * it. Call at component init.
 */
export function useOrigin(): () => string | undefined {
	let origin = $state<string>();
	onMount(() => {
		origin = location.origin;
	});
	return () => origin;
}
