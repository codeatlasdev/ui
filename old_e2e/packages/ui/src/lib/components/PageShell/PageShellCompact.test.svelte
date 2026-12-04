<script lang="ts">
	import { Users } from "@lucide/svelte";
	import Button from "../Button/Button.svelte";
	import PageShell from "./PageShell.svelte";

	let {
		density,
		description = "Everyone who can sign in to this workspace.",
		filled = 1,
		active = [],
		withFilters = false,
		withView = false,
		withStatus = false,
	}: {
		density?: "comfortable" | "compact";
		description?: string;
		filled?: number;
		active?: { id: string; label: string; onremove: () => void }[];
		withFilters?: boolean;
		withView?: boolean;
		withStatus?: boolean;
	} = $props();
</script>

{#snippet actions()}
	{#each { length: filled } as _, i (i)}<Button variant="filled" size="sm">New {i}</Button>{/each}
	<Button variant="ghost" size="sm">Export</Button>
{/snippet}
{#snippet filters()}<p>Status filter</p>{/snippet}
{#snippet view()}<Button variant="ghost" size="sm">Board</Button>{/snippet}
{#snippet status()}<span>Synced</span>{/snippet}

<div class="cmp-host">
	<PageShell
		title="Users"
		icon={Users}
		count={128}
		{description}
		{density}
		{actions}
		filters={withFilters ? filters : undefined}
		activeFilters={active}
		view={withView ? view : undefined}
		status={withStatus ? status : undefined}
	>
		<p data-testid="content">First row</p>
	</PageShell>
</div>

<style>
	.cmp-host { display: flex; flex-direction: column; width: 100vw; height: 100vh; overflow: hidden; }
</style>
