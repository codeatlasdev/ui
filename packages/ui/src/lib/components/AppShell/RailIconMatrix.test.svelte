<script lang="ts">
	import { Hash } from "@lucide/svelte";
	import RailGroup from "./RailGroup.svelte";
	import RailIcon from "./RailIcon.svelte";
	import RailList from "./RailList.svelte";

	// Every state the rail shows, one tile each, in a column as wide as the rail.
	const states = [
		{ name: "default", props: {} },
		{ name: "selected", props: { selected: true } },
		{ name: "unread", props: { unread: true } },
		{ name: "mention", props: { badge: 3 } },
		{ name: "mention 120", props: { badge: 120 } },
		{ name: "muted", props: { muted: true, unread: true } },
		{ name: "selected + mention", props: { selected: true, badge: 7 } },
		{ name: "circle", props: { shape: "circle" as const } },
		{ name: "square", props: { shape: "square" as const } },
		{ name: "dot only", props: { indicator: "dot" as const, unread: true } },
	];
	let root = $state<HTMLElement | null>(null);

	// The drag engine marks the lifted tile; the styles come with the list.
	$effect(() => {
		root?.querySelector('[data-ca-label="dragging"]')?.setAttribute("data-dnd-dragging", "");
	});
</script>

<div bind:this={root} data-testid="matrix" style="display:flex;gap:16px;padding:24px;width:max-content;align-items:flex-start">
	{#each states as s (s.name)}
		<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:76px">
			<ul class="ca-rail-list" style="width:var(--ca-rail-width)">
				<RailIcon label={s.name} {...s.props}><Hash size={20} aria-hidden="true" /></RailIcon>
			</ul>
			<span style="font-size:11px;text-align:center;color:var(--ca-text-secondary)">{s.name}</span>
		</div>
	{/each}
	<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:76px">
		<RailList label="Dragging" ids={["dragging"]} onReorder={() => {}}>
			<RailIcon id="dragging" label="dragging"><Hash size={20} aria-hidden="true" /></RailIcon>
		</RailList>
		<span style="font-size:11px;text-align:center;color:var(--ca-text-secondary)">dragging</span>
	</div>
	<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:76px">
		<ul class="ca-rail-list" style="width:var(--ca-rail-width)">
			<RailGroup label="folder" open badge={2}>
				<RailIcon label="inside"><Hash size={20} aria-hidden="true" /></RailIcon>
			</RailGroup>
		</ul>
		<span style="font-size:11px;text-align:center;color:var(--ca-text-secondary)">folder open</span>
	</div>
	<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:76px">
		<ul class="ca-rail-list" style="width:var(--ca-rail-width)">
			<RailGroup label="closed" badge={2}><RailIcon label="inside"><Hash size={20} aria-hidden="true" /></RailIcon></RailGroup>
		</ul>
		<span style="font-size:11px;text-align:center;color:var(--ca-text-secondary)">folder closed</span>
	</div>
</div>
