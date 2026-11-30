<script lang="ts">
	import PageShell from "./PageShell.svelte";
	import Tabs from "../Tabs/Tabs.svelte";
	import TabsList from "../Tabs/TabsList.svelte";
	import TabsTrigger from "../Tabs/TabsTrigger.svelte";

	let {
		width,
		layout,
		maxWidth,
		withAside = false,
		withTabs = false,
		asideLabel,
	}: {
		width?: "reading" | "wide";
		layout?: "record" | "dashboard" | "settings" | "form" | "table" | "fluid";
		maxWidth?: string;
		withAside?: boolean;
		withTabs?: boolean;
		asideLabel?: string;
	} = $props();
	const tabs = ["Overview", "Activity", "Members", "Billing", "Integrations", "Security", "Webhooks", "Audit log", "Advanced settings"];
</script>

{#snippet aside()}
	<nav aria-label="On this page"><a href="#a">Profile</a></nav>
{/snippet}

<div style="display:flex;flex-direction:column;width:100vw;height:100vh;overflow:hidden">
	<PageShell title="Settings" description="Workspace settings." {width} {layout} {maxWidth} {asideLabel} aside={withAside ? aside : undefined}>
		{#if withTabs}
			<Tabs value="Overview">
				<TabsList aria-label="Sections">
					{#each tabs as t (t)}<TabsTrigger value={t}>{t}</TabsTrigger>{/each}
				</TabsList>
			</Tabs>
		{/if}
		<p data-testid="content">Content</p>
	</PageShell>
</div>
