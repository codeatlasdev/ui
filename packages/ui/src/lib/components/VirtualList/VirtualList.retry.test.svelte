<script lang="ts">
	import { type PageMode, pageLoad } from "../../../../tests/_helpers/dom-layer/page-load.svelte.ts";
	import VirtualList from "./VirtualList.svelte";

	let { mode, onload }: { mode: PageMode; onload: () => void } = $props();
	const page = pageLoad(() => ({ mode, onload }), (items) => items.unshift(items[0] - 1));
</script>

<VirtualList items={page.items} getKey={(n) => n} label="Messages" hasMore={page.hasMore} loadingMore={page.loadingMore} loadError={page.loadError} onloadmore={page.onloadmore}>
	{#snippet item(n)}<p>Post {n}</p>{/snippet}
</VirtualList>
