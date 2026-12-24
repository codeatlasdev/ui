<script lang="ts">
	import ResizableHandle from "./ResizableHandle.svelte";
	import ResizablePanel from "./ResizablePanel.svelte";
	import ResizablePanels from "./ResizablePanels.svelte";

	let {
		sizes = $bindable(),
		onlayoutchange,
		onlayout,
		persist,
		editor = 50,
	}: {
		sizes?: number[];
		onlayoutchange?: (sizes: number[]) => void;
		onlayout?: (sizes: number[]) => void;
		persist?: string;
		/** The editor's `defaultSize`; `null` leaves it unset. */
		editor?: number | null;
	} = $props();
	let terminal = $state(true);
	export const showTerminal = (show: boolean) => (terminal = show);
	export const set = (next: number[]) => (sizes = next);
	export const get = () => sizes;
</script>

<ResizablePanels label="Workspace" {persist} bind:sizes {onlayoutchange} {onlayout}>
	<ResizablePanel id="files" defaultSize={25}>Files</ResizablePanel>
	<ResizableHandle label="Resize files" />
	<ResizablePanel id="editor" defaultSize={editor ?? undefined}>Editor</ResizablePanel>
	{#if terminal}
		<ResizableHandle label="Resize editor" />
		<ResizablePanel id="terminal" defaultSize={25}>Terminal</ResizablePanel>
	{/if}
</ResizablePanels>
