<script lang="ts">
	import FeedList from "./FeedList.svelte";

	interface Props {
		/** What the fetch does: fails quietly, rejects, was already failed, or brings a row (three times). */
		mode: "fail" | "reject" | "error" | "grow";
		onload: () => void;
	}
	let { mode, onload }: Props = $props();
	let items = $state([1, 2, 3, 4, 5]);
	let loading = $state(false);
	const failed = $derived(mode === "error" ? new Error("500") : undefined);

	async function load() {
		onload();
		loading = true;
		await new Promise((r) => setTimeout(r, 0));
		loading = false;
		if (mode === "reject") throw new Error("500");
		if (mode === "grow") items.push(items.length + 1);
	}
</script>

<FeedList {items} getKey={(n) => n} label="Feed" hasMore={mode !== "grow" || items.length < 8} loadingMore={loading} loadError={failed} onloadmore={load}>
	{#snippet item(n)}<p>Post {n}</p>{/snippet}
</FeedList>
