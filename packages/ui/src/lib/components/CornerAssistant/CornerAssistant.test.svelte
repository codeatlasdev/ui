<script lang="ts">
	import { createRawSnippet } from "svelte";
	import type { FabSide } from "../../stores/fab-slot.svelte.js";
	import CornerAssistant from "./CornerAssistant.svelte";
	import Fab from "./Fab.test.svelte";

	let {
		fab,
		open = $bindable(true),
		...rest
	}: { fab?: FabSide; open?: boolean; [key: string]: unknown } = $props();

	const character = createRawSnippet(() => ({
		render: () =>
			`<svg data-testid="character" viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="18" fill="currentColor"/></svg>`,
	}));
</script>

{#if fab}<Fab side={fab} />{/if}
<CornerAssistant {character} bubble="Need a hand?" bind:open {...rest} />
