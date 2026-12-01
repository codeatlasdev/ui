<script lang="ts">
	import { Compass, Plus, Hash } from "@lucide/svelte";
	import RailGroup from "./RailGroup.svelte";
	import RailIcon from "./RailIcon.svelte";
	import RailList from "./RailList.svelte";
	import type { NavReorderEvent } from "./types.js";

	let { order = ["home", "dev", "design"], folderOpen = $bindable(false), onReorder }: {
		order?: string[];
		folderOpen?: boolean;
		onReorder?: (e: NavReorderEvent) => void;
	} = $props();
	let added = $state(0);
	let current = $state("home");
	const names: Record<string, string> = { home: "Home", dev: "Forasteros Dev", design: "Design Club" };
</script>

<nav aria-label="Communities">
	<RailList label="Communities" ids={order} onReorder={(e) => { onReorder?.(e); }}>
		{#each order as id (id)}
			<RailIcon
				{id}
				label={names[id]}
				href="#{id}"
				selected={current === id}
				unread={id === "dev"}
				badge={id === "design" ? 3 : undefined}
				onclick={() => (current = id)}
			>
				<Hash size={20} aria-hidden="true" />
			</RailIcon>
		{/each}
	</RailList>
	<ul class="ca-rail-list" aria-label="More">
		<RailIcon label="Muted server" href="#muted" muted unread><Hash size={20} aria-hidden="true" /></RailIcon>
		<RailGroup label="Work" bind:open={folderOpen} badge={2}>
			<RailIcon label="Ops" href="#ops"><Hash size={20} aria-hidden="true" /></RailIcon>
			<RailIcon label="Billing" href="#billing"><Hash size={20} aria-hidden="true" /></RailIcon>
		</RailGroup>
		<RailIcon label="Add a server" onclick={() => (added += 1)} shape="circle" indicator="none"><Plus size={20} aria-hidden="true" /></RailIcon>
		<RailIcon label="Explore" href="#explore" shape="square"><Compass size={20} aria-hidden="true" /></RailIcon>
	</ul>
	<span data-testid="added">{added}</span>
</nav>
