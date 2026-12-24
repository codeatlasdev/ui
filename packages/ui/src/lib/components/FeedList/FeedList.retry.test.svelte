<script lang="ts">
	import { type PageMode, pageLoad } from "../../../../tests/_helpers/dom-layer/page-load.svelte.ts";
	import FeedList from "./FeedList.svelte";

	let { mode, onload }: { mode: PageMode; onload: () => void } = $props();
	const page = pageLoad(() => ({ mode, onload }), (items) => items.push(items.length + 1));
</script>

<FeedList items={page.items} getKey={(n) => n} label="Feed" hasMore={page.hasMore} loadingMore={page.loadingMore} loadError={page.loadError} onloadmore={page.onloadmore}>
	{#snippet item(n)}<p>Post {n}</p>{/snippet}
</FeedList>
