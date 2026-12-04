<script lang="ts">
	import { Search } from "@lucide/svelte";
	import IconButton from "../Button/IconButton.svelte";
	import MobileHeader from "./MobileHeader.svelte";

	let { title }: { title: string } = $props();
</script>

<MobileHeader {title}>
	{#snippet leading()}<span class="brand" aria-hidden="true">A</span>{/snippet}
	{#snippet trailing()}
		<IconButton variant="ghost" aria-label="Search"><Search size={18} /></IconButton>
		<IconButton variant="ghost" aria-label="Profile">P</IconButton>
	{/snippet}
</MobileHeader>

<style>
	.brand { display: inline-grid; place-items: center; width: 28px; height: 28px; }
</style>
