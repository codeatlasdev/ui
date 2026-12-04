<script lang="ts">
	import PullToRefresh from "./PullToRefresh.svelte";

	interface Props {
		onrefresh?: () => void | Promise<void>;
		threshold?: number;
		disabled?: boolean;
	}
	let { onrefresh = () => {}, threshold, disabled }: Props = $props();
</script>

<PullToRefresh class="host" {onrefresh} {threshold} {disabled} data-testid="ptr">
	<ul>
		{#each Array.from({ length: 30 }, (_, i) => i) as n (n)}
			<li>Notice {n}</li>
		{/each}
	</ul>
</PullToRefresh>

<style>
	:global(.host) {
		height: 300px;
	}
</style>
