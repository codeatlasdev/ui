<script lang="ts">
	import EnvBanner from "./EnvBanner.svelte";
	import TestAccountBanner from "./TestAccountBanner.svelte";

	interface Props {
		kind?: "env" | "test";
		onheaderclick?: () => void;
	}
	let { kind = "env", onheaderclick = () => {} }: Props = $props();
</script>

<header class="host-header" data-testid="header">
	<button type="button" onclick={onheaderclick}>Menu</button>
</header>
<main class="host-main">
	<p>Page</p>
</main>
{#if kind === "env"}
	<EnvBanner label="Staging" />
{:else}
	<TestAccountBanner />
{/if}

<style>
	.host-header {
		position: sticky;
		top: 0;
		height: 56px;
	}
	.host-main {
		min-height: 120vh;
	}
</style>
