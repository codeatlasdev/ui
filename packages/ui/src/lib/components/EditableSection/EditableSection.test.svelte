<script lang="ts">
	import { createDirtyGuard } from "./dirty-guard.svelte.js";
	import DirtyGuardDialog from "./DirtyGuardDialog.svelte";
	import EditableSection from "./EditableSection.svelte";

	let {
		saves = [],
		result = true,
		values: initial = { name: "Ana", email: "", phone: "555" },
		dirtyLog = [],
		gate,
	}: {
		saves?: Record<string, unknown>[];
		result?: boolean | "throw";
		values?: Record<string, unknown>;
		dirtyLog?: boolean[];
		gate?: { release?: () => void };
	} = $props();

	// svelte-ignore state_referenced_locally
	let values = $state<Record<string, unknown>>({ ...initial });
	let dirty = $state(false);
	let left = $state(false);
	let section = $state<EditableSection>();
	const guard = createDirtyGuard(() => dirty, { onstay: () => section?.focus() });
	$effect(() => {
		dirtyLog.push(dirty);
	});

	async function onsave(patch: Record<string, unknown>) {
		saves.push({ ...patch });
		if (gate) await new Promise<void>((r) => (gate.release = r));
		if (result === "throw") throw new Error("nope");
		if (result) values = { ...values, ...patch };
		return result;
	}
</script>

<EditableSection
	title="Contact"
	{values}
	fields={Object.keys(initial).map((key) => ({ key, label: key[0].toUpperCase() + key.slice(1) }))}
	{onsave}
	bind:dirty
	bind:this={section}
>
	{#snippet edit({ draft })}
		{#each Object.keys(initial) as key (key)}
			<label>{key[0].toUpperCase() + key.slice(1)} <input bind:value={draft[key] as string} /></label>
		{/each}
	{/snippet}
</EditableSection>
<output data-testid="dirty">{dirty}</output>
<button type="button" onclick={() => (values = { ...values, name: "From API" })}>Refresh</button>
<button type="button" onclick={() => guard.leave(() => (left = true))}>Leave</button>
<DirtyGuardDialog {guard} />
<output data-testid="left">{left}</output>
