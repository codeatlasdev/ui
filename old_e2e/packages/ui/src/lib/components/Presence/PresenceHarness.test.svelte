<script lang="ts">
	import Avatar from "../Avatar/Avatar.svelte";
	import PresenceDot from "./PresenceDot.svelte";

	let { state }: { state: "online" | "idle" | "offline" } = $props();
</script>

<span class="anchor" data-testid="anchor">
	<Avatar alt="Ana Lima" size="lg" />
	<PresenceDot overlay {state} />
</span>

<style>
	.anchor {
		position: relative;
		display: inline-flex;
	}
</style>
