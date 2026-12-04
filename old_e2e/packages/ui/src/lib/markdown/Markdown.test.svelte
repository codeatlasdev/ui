<script lang="ts">
	import Markdown from "./Markdown.svelte";

	let { source = "", streaming = false }: { source?: string; streaming?: boolean } = $props();
</script>

<div style="width:360px"><Markdown {source} {streaming} /></div>
