<script lang="ts">
	import Button from "../Button/Button.svelte";
	import Sheet from "./Sheet.svelte";

	interface Props {
		title?: string;
		description?: string;
		onclose?: () => void;
		swipeToDismiss?: boolean;
		/** Extra paragraphs in the body, to make it taller than the panel's max-height. */
		rows?: number;
		snapPoints?: number[];
	}
	let { title = "Switch session", description = "Choose the active account", onclose, swipeToDismiss = true, rows = 0, snapPoints }: Props = $props();
	let open = $state(false);
	let snap = $state(0);
</script>

<Button onclick={() => (open = true)}>Open sheet</Button>
<output data-testid="snap">{snap}</output>
<Sheet bind:open bind:snap {title} {description} {onclose} {swipeToDismiss} {snapPoints}>
	<ul>
		<li><button type="button">Account A</button></li>
		<li><button type="button">Account B</button></li>
	</ul>
	{#each { length: rows }, i (i)}<p>Row {i + 1}</p>{/each}
	{#snippet footer()}
		<Button>New session</Button>
	{/snippet}
</Sheet>
