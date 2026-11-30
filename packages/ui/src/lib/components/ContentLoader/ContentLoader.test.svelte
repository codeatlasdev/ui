<script lang="ts">
	import ContentLoader from "./ContentLoader.svelte";

	interface Props {
		loading?: boolean;
		delayMs?: number;
		captionAfterMs?: number;
		minHeight?: string;
		withMark?: boolean;
	}
	let { loading = true, delayMs, captionAfterMs, minHeight, withMark = false }: Props = $props();
</script>

{#if withMark}
	<ContentLoader {loading} {delayMs} {captionAfterMs} {minHeight}>
		{#snippet mark()}<b data-testid="custom-mark">M</b>{/snippet}
		<p data-testid="content">Loaded</p>
	</ContentLoader>
{:else}
	<ContentLoader {loading} {delayMs} {captionAfterMs} {minHeight}>
		<p data-testid="content">Loaded</p>
	</ContentLoader>
{/if}
