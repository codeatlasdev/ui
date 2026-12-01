<script lang="ts">
	import { LayoutGrid, List } from "@lucide/svelte";
	import DisplayOptions, { type DisplaySection } from "./DisplayOptions.svelte";
	import { type DisplayStorage, useDisplayOptions } from "./display-options.svelte.js";

	let {
		userId = "u1",
		storage = undefined,
		version = 1,
		chipCount = 14,
		changes = [],
		resets = [],
		saved = [],
		shortcuts = false,
		withSave = false,
		savedDefault = undefined,
	}: {
		userId?: string;
		storage?: DisplayStorage;
		version?: number;
		chipCount?: number;
		changes?: string[];
		resets?: number[];
		saved?: unknown[];
		shortcuts?: boolean;
		withSave?: boolean;
		savedDefault?: Record<string, unknown>;
	} = $props();

	// svelte-ignore state_referenced_locally
	const chipIds = Array.from({ length: chipCount }, (_, i) => `p${i}`);
	const base = {
		layout: "board",
		group: "stage",
		sort: "updated",
		sortReverse: false,
		showEmpty: false,
		props: Object.fromEntries(chipIds.map((c, i) => [c, i < 4])),
	};
	// svelte-ignore state_referenced_locally
	let defaults = $state<typeof base>(savedDefault ? ({ ...base, ...savedDefault } as typeof base) : base);
	// svelte-ignore state_referenced_locally
	const opts = useDisplayOptions("deals", () => defaults, { userId, storage, version });

	const sections: DisplaySection[] = [
		{ kind: "layout", id: "layout", options: [{ id: "board", label: "Board", icon: LayoutGrid }, { id: "list", label: "List", icon: List }] },
		{ kind: "select", id: "group", label: "Columns", options: [{ id: "stage", label: "Stage" }, { id: "owner", label: "Owner" }] },
		{ kind: "select", id: "sort", label: "Ordering", reverse: true, options: [{ id: "updated", label: "Updated" }, { id: "name", label: "Name" }] },
		{ kind: "switch", id: "showEmpty", label: "Show empty columns" },
		{ kind: "chips", id: "props", label: "Card properties", options: chipIds.map((id) => ({ id, label: `Prop ${id.slice(1)}` })) },
	];
</script>

<div class="bar">
	<DisplayOptions
		{sections}
		value={opts.value}
		{defaults}
		modified={opts.modified}
		onchange={(v, id) => {
			changes.push(id);
			opts.set(id, v[id] as never);
		}}
		onreset={() => {
			resets.push(1);
			opts.reset();
		}}
		onsavedefault={withSave ? (v) => saved.push($state.snapshot(v)) : undefined}
		layoutShortcut={shortcuts ? "Mod+B" : undefined}
		openShortcut={shortcuts ? "Shift+V" : undefined}
	/>
	<output data-testid="layout">{opts.value.layout}</output>
	<output data-testid="modified">{opts.modified ? "yes" : "no"}</output>
	<input data-testid="field" aria-label="Search" />
</div>

<style>
	.bar { display: flex; gap: 12px; padding: 24px; justify-content: flex-end; }
</style>
