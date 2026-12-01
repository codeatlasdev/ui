<script lang="ts">
	import VirtualKeyboard from "./VirtualKeyboard.svelte";

	interface Props {
		layout?: "qwerty" | "numeric";
		size?: "md" | "lg" | "xl";
		maxlength?: number;
		initial?: string;
		onenter?: (v: string) => void;
	}
	let { layout = "qwerty", size, maxlength, initial = "", onenter }: Props = $props();
	// svelte-ignore state_referenced_locally
	let value = $state(initial);
</script>

<label>Name <input id="field" bind:value /></label>
<VirtualKeyboard {layout} {size} {maxlength} bind:value {onenter} />
<output data-testid="value">{value}</output>
