<script lang="ts">
	import { edgeSwipeBack } from "./edge-swipe-back.js";

	let { onback }: { onback?: () => void } = $props();
</script>

<main class="app" use:edgeSwipeBack={onback ? { onback } : undefined}>
	<h1>Inbox</h1>
	<p>Standalone app</p>
</main>

<style>
	.app {
		min-height: 100vh;
	}
</style>
