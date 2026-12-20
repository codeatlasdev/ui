<script lang="ts">
	import WorkspaceFrame from "./WorkspaceFrame.svelte";

	let { onexit }: { onexit: () => void } = $props();
</script>

<WorkspaceFrame {onexit} sideOpen sideLabel="Properties">
	{#snippet side()}
		<input aria-label="Name" />
		<div contenteditable="true" role="textbox" tabindex="0" aria-label="Notes"></div>
		<input type="checkbox" aria-label="Locked" />
	{/snippet}
	<button type="button">Shape</button>
</WorkspaceFrame>
