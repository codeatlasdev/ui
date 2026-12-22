<script lang="ts">
	import Markdown from "./Markdown.svelte";

	let { source, streaming = false }: { source: string; streaming?: boolean } = $props();
</script>

<Markdown {source} {streaming}>
	{#snippet link({ href, external, children })}
		<a {href} class="chip" data-external={external}>{@render children()}</a>
	{/snippet}
</Markdown>
