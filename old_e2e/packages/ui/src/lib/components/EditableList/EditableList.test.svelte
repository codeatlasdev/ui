<script lang="ts">
	import Toaster from "../Toast/Toaster.svelte";
	import EditableList from "./EditableList.svelte";

	type Stage = { id: string; name: string; kind: string; count: number };

	let {
		n = 100,
		orders = [],
		adds = [],
		removed = [],
		undone = [],
		failRemove = false,
		required = false,
		longName = false,
		searchFrom,
		movable = true,
		confirmRemove = true,
	}: {
		n?: number;
		orders?: string[][];
		adds?: (string | undefined)[];
		removed?: string[];
		undone?: string[];
		failRemove?: boolean;
		required?: boolean;
		longName?: boolean;
		searchFrom?: number;
		movable?: boolean;
		confirmRemove?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	let stages = $state<Stage[]>(
		Array.from({ length: n }, (_, i) => ({
			id: `s${i + 1}`,
			name: i === 3 && longName ? "A very long stage name that cannot fit in a narrow row at all, never" : `Stage ${i + 1}`,
			kind: "Open",
			count: i,
		}))
	);
	let destination = $state("s1");
	let editing = $state<string | undefined>();
	let nextId = 1000;

	function onadd(afterId?: string) {
		adds.push(afterId);
		const id = `n${nextId++}`;
		const at = afterId ? stages.findIndex((s) => s.id === afterId) + 1 : stages.length;
		stages = [...stages.slice(0, at), { id, name: "New stage", kind: "Open", count: 0 }, ...stages.slice(at)];
		return id;
	}
	function onreorder(ids: string[]) {
		orders.push(ids);
		stages = ids.map((id) => stages.find((s) => s.id === id) as Stage);
	}
	async function onremove(s: Stage) {
		removed.push(`${s.id}->${destination}`);
		if (failRemove) throw new Error("nope");
		stages = stages.filter((x) => x.id !== s.id);
	}
</script>

<EditableList
	items={stages}
	getId={(s) => s.id}
	getLabel={(s) => s.name}
	label="Stages"
	addLabel="New stage"
	{onadd}
	onreorder={movable ? onreorder : undefined}
	{onremove}
	onundo={(s) => undone.push(s.id)}
	needsConfirm={() => confirmRemove}
	canRemove={() => !required}
	removeBlockedReason="Every funnel needs a stage"
	{searchFrom}
	bind:editingId={editing}
>
	{#snippet leading()}<span aria-hidden="true">●</span>{/snippet}
	{#snippet tag(s)}{s.kind}{/snippet}
	{#snippet meta(s)}{s.count} deals{/snippet}
	{#snippet detail(s)}
		<label>Name <input value={s.name} /></label>
	{/snippet}
	{#snippet deleteBody(s)}
		<label>Move deals to
			<select bind:value={destination}>
				{#each stages.filter((x) => x.id !== s.id).slice(0, 3) as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
			</select>
		</label>
	{/snippet}
</EditableList>
<Toaster />
<output data-testid="editing">{editing ?? ""}</output>
