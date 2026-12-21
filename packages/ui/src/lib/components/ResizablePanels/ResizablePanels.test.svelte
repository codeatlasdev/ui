<script lang="ts">
	import ResizableHandle from "./ResizableHandle.svelte";
	import ResizablePanel from "./ResizablePanel.svelte";
	import ResizablePanels from "./ResizablePanels.svelte";

	let {
		sizes = $bindable(),
		onlayoutchange,
		onlayout,
	}: {
		sizes?: number[];
		onlayoutchange?: (sizes: number[]) => void;
		onlayout?: (sizes: number[]) => void;
	} = $props();
	export const set = (next: number[]) => (sizes = next);
	export const get = () => sizes;
</script>

<ResizablePanels label="Workspace" bind:sizes {onlayoutchange} {onlayout}>
	<ResizablePanel id="files" defaultSize={25}>Files</ResizablePanel>
	<ResizableHandle label="Resize files" />
	<ResizablePanel id="editor" defaultSize={50}>Editor</ResizablePanel>
	<ResizableHandle label="Resize editor" />
	<ResizablePanel id="terminal" defaultSize={25}>Terminal</ResizablePanel>
</ResizablePanels>
