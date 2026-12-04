<script lang="ts">
	import PropertyList from "./PropertyList.svelte";
	import PropertyRow from "./PropertyRow.svelte";

	let {
		saved = [],
		errors = [],
		fail = false,
		density,
		collapsible = false,
		gate,
	}: {
		saved?: unknown[];
		errors?: unknown[];
		fail?: boolean;
		density?: "compact" | "comfortable";
		collapsible?: boolean;
		gate?: { release?: () => void };
	} = $props();

	let stage = $state("Meeting booked");
	let name = $state("Ana Souza");
	let copied = $state(0);

	async function onsave(v: unknown) {
		saved.push(v);
		if (gate) await new Promise<void>((r) => (gate.release = r));
		if (fail) throw new Error("nope");
		return true;
	}
	const onerror = (e: unknown) => errors.push(e);
</script>

<PropertyList label="Deal" {density} count={4} {collapsible}>
	<PropertyRow label="Stage" {onsave} {onerror}>
		{#snippet value()}{stage}{/snippet}
		{#snippet editor({ save })}
			{#each ["Won", "Lost"] as option (option)}
				<button
					type="button"
					onclick={() => {
						stage = option;
						void save(option);
					}}>{option}</button
				>
			{/each}
		{/snippet}
	</PropertyRow>
	<PropertyRow label="Owner" inline {onsave} {onerror}>
		{#snippet value()}{name}{/snippet}
		{#snippet editor({ save })}
			<input aria-label="Owner name" bind:value={name} onkeydown={(e) => e.key === "Enter" && save(name)} />
		{/snippet}
		{#snippet actions()}
			<button type="button" aria-label="Copy owner" onclick={() => copied++}>Copy</button>
		{/snippet}
	</PropertyRow>
	<PropertyRow label="Email" {onsave} {onerror}>
		{#snippet editor({ save })}
			<button type="button" onclick={() => save("a@b.c")}>Set</button>
		{/snippet}
	</PropertyRow>
	<PropertyRow label="Created by" />
</PropertyList>
<output data-testid="copied">{copied}</output>
