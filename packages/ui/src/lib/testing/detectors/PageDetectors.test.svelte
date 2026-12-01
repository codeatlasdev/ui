<script lang="ts">
	import Button from "../../components/Button/Button.svelte";
	import Dialog from "../../components/Dialog/Dialog.svelte";
	import EmptyState from "../../components/EmptyState/EmptyState.svelte";
	import ExternalLink from "../../components/ExternalLink/ExternalLink.svelte";
	import PageFrame from "../../components/PageFrame/PageFrame.svelte";
	import Table from "../../components/Table/Table.svelte";
	import Tabs from "../../components/Tabs/Tabs.svelte";
	import TabsList from "../../components/Tabs/TabsList.svelte";
	import TabsTrigger from "../../components/Tabs/TabsTrigger.svelte";

	// One planted defect of the components detectors (#1581), or the same screen fixed with the library's component.
	let { defect, fixed = false }: { defect: string; fixed?: boolean } = $props();
</script>

<main>
	{#if defect === "clickable"}
		{#if fixed}
			<Button variant="ghost">Open settings</Button>
		{:else}
			<div style="cursor: pointer; padding: 8px">Open settings</div>
		{/if}
	{:else if defect === "backdrop"}
		{#if fixed}
			<Dialog open title="Settings">Body</Dialog>
		{:else}
			<div style="position: fixed; inset: 0; background: rgba(0, 0, 0, 0.5)"><div style="background: #fff; margin: 40px; padding: 16px">Settings</div></div>
		{/if}
	{:else if defect === "tabs"}
		{#if fixed}
			<Tabs value="a">
				<TabsList>
					<TabsTrigger value="a">Account</TabsTrigger>
					<TabsTrigger value="b">Plan</TabsTrigger>
				</TabsList>
			</Tabs>
		{:else}
			<div role="tablist">
				<button role="tab" aria-selected="true">Account</button>
				<button role="tab" aria-selected="false">Plan</button>
			</div>
		{/if}
	{:else if defect === "link"}
		{#if fixed}
			<ExternalLink href="https://example.com">Docs</ExternalLink>
		{:else}
			<a href="https://example.com" target="_blank" rel="noopener">Docs</a>
		{/if}
	{:else if defect === "dialog-title"}
		{#if fixed}
			<Dialog open title="Edit profile">Body</Dialog>
		{:else}
			<Dialog open>Body</Dialog>
		{/if}
	{:else if defect === "icon-name"}
		{#if fixed}
			<Button aria-label="Settings"><svg aria-hidden="true" width="16" height="16"></svg></Button>
		{:else}
			<Button><svg aria-hidden="true" width="16" height="16"></svg></Button>
		{/if}
	{:else if defect === "empty"}
		<Table>
			<thead><tr><th>User</th></tr></thead>
			<tbody>
				{#if fixed}
					<tr><td><EmptyState title="No users yet" /></td></tr>
				{/if}
			</tbody>
		</Table>
	{:else if defect === "z-index"}
		<div style="position: fixed; bottom: 0; left: 0; background: #eee; padding: 8px; z-index: {fixed ? 'var(--ca-z-modal)' : '1250'}">Banner</div>
	{:else if defect === "part"}
		<PageFrame mode="page" label="Deals" asideWidth={fixed ? "20rem" : undefined}>
			{#snippet aside()}<p>Preview</p>{/snippet}
			<p>Content</p>
		</PageFrame>
		{#if !fixed}
			<style>
				.ca-x-aside-layout {
					gap: 3rem;
				}
			</style>
		{/if}
	{:else if defect === "source"}
		<Button aria-label="">
			<svg aria-hidden="true" width="16" height="16"></svg>
		</Button>
		<button style="width: 16px; height: 16px; padding: 0">x</button>
	{/if}
</main>
