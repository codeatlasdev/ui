<script lang="ts">
	// #1066: a handler passed as an attribute to a component that owns the same handler on its root.
	import Accordion from "./Accordion/Accordion.svelte";
	import AccordionItem from "./Accordion/AccordionItem.svelte";
	import InfoTip from "./InfoTip/InfoTip.svelte";
	import SkipLink from "./SkipLink/SkipLink.svelte";
	import ThemeToggle from "./ThemeToggle/ThemeToggle.svelte";

	let { which, spy }: { which: string; spy: (e: Event) => void } = $props();
</script>

{#if which === "ThemeToggle"}
	<ThemeToggle onclick={spy} />
{:else if which === "InfoTip"}
	<InfoTip content="Help" label="Help" onclick={spy} />
{:else if which === "SkipLink"}
	<main id="main" tabindex="-1">Main</main>
	<SkipLink onclick={spy} />
{:else if which === "Accordion"}
	<Accordion onkeydown={spy}>
		<AccordionItem value="one" title="First">One</AccordionItem>
		<AccordionItem value="two" title="Second">Two</AccordionItem>
	</Accordion>
{/if}
