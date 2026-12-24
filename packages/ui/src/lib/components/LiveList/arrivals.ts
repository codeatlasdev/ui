import { onMount } from "svelte";

/** Marks an element added after its component mounted, so only what arrives moves, never the first paint. */
export function arrivals() {
	let mounted = false;
	onMount(() => void (mounted = true));
	return (node: HTMLElement) => {
		if (mounted) node.dataset.new = "";
	};
}
