<script lang="ts">
	import DocumentTabs from "./DocumentTabs.svelte";
	import type { DocumentTab, DocumentTabsReorder } from "./document-tabs.js";

	let {
		onclose,
		onreorder,
		onrename,
		activation,
	}: {
		onclose?: (id: string) => void;
		onreorder?: (move: DocumentTabsReorder) => void;
		onrename?: (id: string, label: string) => void;
		activation?: "automatic" | "manual";
	} = $props();

	let tabs = $state<DocumentTab[]>([
		{ id: "readme", label: "README", pinned: true },
		{ id: "notes", label: "notes.md", status: "dirty" },
		{ id: "app", label: "app.ts" },
		{ id: "log", label: "build.log", status: "busy" },
	]);
	let value = $state("notes");
</script>

<DocumentTabs
	{tabs}
	bind:value
	label="Editors"
	{activation}
	onclose={(id) => {
		onclose?.(id);
		tabs = tabs.filter((t) => t.id !== id);
	}}
	onreorder={(move) => {
		onreorder?.(move);
		const next = tabs.slice();
		const [tab] = next.splice(move.from, 1);
		next.splice(move.to, 0, tab);
		tabs = next;
	}}
	onrename={(id, label) => {
		onrename?.(id, label);
		tabs = tabs.map((t) => (t.id === id ? { ...t, label } : t));
	}}
>
	{#snippet actions()}<button type="button">New tab</button>{/snippet}
</DocumentTabs>
<output data-testid="value">{value}</output>
