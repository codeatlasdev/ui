<script lang="ts">
	import AppForm from "../AppForm/AppForm.svelte";
	import AppSettings from "../AppSettings/AppSettings.svelte";
	import PageFrame from "../PageFrame/PageFrame.svelte";
	import PageShell from "./PageShell.svelte";

	type Kind = "preview" | "properties" | "help";
	let {
		comp,
		asideKind,
		asideWidth,
		stickyOffset,
		tall = false,
	}: {
		comp: "PageShell" | "AppForm" | "AppSettings" | "PageFrame";
		asideKind?: Kind;
		asideWidth?: string;
		stickyOffset?: string;
		tall?: boolean;
	} = $props();
	const tabs = [{ value: "general", label: "General" }];
</script>

{#snippet aside()}
	<div class="ak-aside" class:ak-aside--tall={tall}>Preview</div>
{/snippet}

<div class="ak-host">
	{#if comp === "PageShell"}
		<PageShell title="Coupon" {aside} {asideKind} {asideWidth} {stickyOffset}><p>Form</p></PageShell>
	{:else if comp === "AppForm"}
		<AppForm title="Coupon" {aside} {asideKind} {asideWidth} {stickyOffset}><p>Form</p></AppForm>
	{:else if comp === "AppSettings"}
		<AppSettings title="Settings" {tabs} {aside} {asideKind} {asideWidth} {stickyOffset}><p>Form</p></AppSettings>
	{:else}
		<PageFrame mode="page" label="Coupon" {aside} {asideKind} {asideWidth} {stickyOffset}><p>Form</p></PageFrame>
	{/if}
</div>

<style>
	.ak-host { display: flex; flex-direction: column; width: 100vw; height: 100vh; overflow: hidden; }
	.ak-aside--tall { min-block-size: 1500px; }
</style>
