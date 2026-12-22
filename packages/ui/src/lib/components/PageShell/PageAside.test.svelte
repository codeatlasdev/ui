<script lang="ts">
	import AppForm from "../AppForm/AppForm.svelte";
	import AsideSplit from "../AsideSplit/AsideSplit.svelte";
	import AppSettings from "../AppSettings/AppSettings.svelte";
	import PageFrame from "../PageFrame/PageFrame.svelte";
	import PageShell from "./PageShell.svelte";

	let {
		page,
		contentReady,
		header = false,
		asideStacked,
		titled = true,
		embedded = false,
		stickyOffset,
	}: {
		page: "shell" | "form" | "settings" | "frame" | "split";
		contentReady?: boolean;
		header?: boolean;
		asideStacked?: "below" | "sheet";
		titled?: boolean;
		embedded?: boolean;
		stickyOffset?: string;
	} = $props();
	const tabs = [{ value: "general", label: "General" }];
</script>

{#snippet own()}<div data-testid="own-header">Deals · 128</div>{/snippet}
{#snippet aside()}<p>Summary</p>{/snippet}

<main id="main">
	{#if page === "shell"}
		<PageShell title={titled ? "Deals" : undefined} {contentReady} header={header ? own : undefined} asideLabel="Preview" {asideStacked} {stickyOffset} {aside}>
			<p>Rows</p>
		</PageShell>
	{:else if page === "form"}
		<AppForm title="New deal" {embedded} {stickyOffset} {contentReady} {aside}><p>Fields</p></AppForm>
	{:else if page === "split"}
		<PageShell title="Deal" scroll={false}>
			<AsideSplit asideLabel="Summary" {stickyOffset} {contentReady} {aside}><p>Fields</p></AsideSplit>
		</PageShell>
	{:else if page === "frame"}
		<PageFrame mode="page" title="Deal" {stickyOffset} {contentReady} {aside}><p>Fields</p></PageFrame>
	{:else}
		<AppSettings title="Settings" {tabs} activeTab="general" {embedded} {stickyOffset} {contentReady} {aside}>
			<p>Fields</p>
		</AppSettings>
	{/if}
</main>
