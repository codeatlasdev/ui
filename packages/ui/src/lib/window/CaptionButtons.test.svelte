<script lang="ts">
	import CaptionButtons from "./CaptionButtons.svelte";

	let {
		state,
		onmaximizerect,
	}: { state?: "rest" | "hover" | "press"; onmaximizerect?: (rect: DOMRect | null) => void } =
		$props();
</script>

<CaptionButtons buttons={["minimize", "maximize", "close"]} maximizeState={state} {onmaximizerect} />
