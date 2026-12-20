<script lang="ts">
	import EditableList from "./EditableList.svelte";

	type Stage = { id: string; name: string };
	let {
		mode,
		onedit,
		oncreate,
	}: {
		mode: "edit" | "draft";
		onedit?: (item: Stage) => void;
		oncreate?: (item: Stage, afterId?: string) => boolean | void | Promise<boolean | void>;
	} = $props();

	let items = $state<Stage[]>([
		{ id: "a", name: "Lead" },
		{ id: "b", name: "Won" },
	]);
</script>

{#if mode === "edit"}
	<EditableList {items} getId={(s) => s.id} getLabel={(s) => s.name} label="Stages" {onedit}>
		{#snippet detail(s)}<input aria-label="Name" bind:value={s.name} />{/snippet}
	</EditableList>
{:else}
	<EditableList
		{items}
		getId={(s) => s.id}
		getLabel={(s) => s.name}
		label="Stages"
		addLabel="Add stage"
		draft={() => ({ id: "new", name: "" })}
		oncreate={async (s, afterId) => {
			const ok = await oncreate?.(s, afterId);
			if (ok !== false) items.push({ ...s });
			return ok;
		}}
	>
		{#snippet detail(s)}<input aria-label="Name" bind:value={s.name} />{/snippet}
	</EditableList>
{/if}
