<script lang="ts">
	import WorkspaceFrame from "./WorkspaceFrame.svelte";

	let { onexit, sideOpen = $bindable(true) }: { onexit: () => void; sideOpen?: boolean } = $props();
</script>

<WorkspaceFrame {onexit} bind:sideOpen sideLabel="Properties">
	{#snippet side()}
		<input aria-label="Name" />
		<div contenteditable="true" role="textbox" tabindex="0" aria-label="Notes"></div>
		<input type="checkbox" aria-label="Locked" />
	{/snippet}
	<button type="button">Shape</button>
</WorkspaceFrame>
