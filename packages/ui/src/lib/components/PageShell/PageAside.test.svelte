<script lang="ts">
	import AppForm from "../AppForm/AppForm.svelte";
	import AppSettings from "../AppSettings/AppSettings.svelte";
	import PageFrame from "../PageFrame/PageFrame.svelte";
	import PageShell from "./PageShell.svelte";

	let {
		page,
		contentReady,
		header = false,
		asideStacked,
		titled = true,
	}: {
		page: "shell" | "form" | "settings" | "frame";
		contentReady?: boolean;
		header?: boolean;
		asideStacked?: "below" | "sheet";
		titled?: boolean;
	} = $props();
	const tabs = [{ value: "general", label: "General" }];
</script>

{#snippet own()}<div data-testid="own-header">Deals · 128</div>{/snippet}
{#snippet aside()}<p>Summary</p>{/snippet}

<main id="main">
	{#if page === "shell"}
		<PageShell title={titled ? "Deals" : undefined} {contentReady} header={header ? own : undefined} asideLabel="Preview" {asideStacked} {aside}>
			<p>Rows</p>
		</PageShell>
	{:else if page === "form"}
		<AppForm title="New deal" {contentReady} {aside}><p>Fields</p></AppForm>
	{:else if page === "frame"}
		<PageFrame mode="page" title="Deal" {contentReady} {aside}><p>Fields</p></PageFrame>
	{:else}
		<AppSettings title="Settings" {tabs} activeTab="general" {contentReady} {aside}>
			<p>Fields</p>
		</AppSettings>
	{/if}
</main>
