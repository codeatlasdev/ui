<script lang="ts">
	import Boundary, { type BoundaryShape } from "./Boundary.svelte";
	import { createResource } from "../../resource/resource.svelte.js";

	interface Props {
		load: (signal: AbortSignal) => Promise<string[]>;
		shape?: BoundaryShape;
		delay?: number;
		/** `empty`: our own empty slot; `error`: our own error slot; `none`: neither (the defaults). */
		custom?: "none" | "empty" | "error";
		isEmpty?: boolean | ((d: string[]) => boolean);
	}
	let { load, shape = "list:5", delay, custom = "none", isEmpty }: Props = $props();

	// svelte-ignore state_referenced_locally
	export const resource = createResource(load, { isEmpty });
</script>

{#snippet rows(items: string[])}
	<ul class="rows" data-testid="rows">
		{#each items as r (r)}<li class="row">{r}</li>{/each}
	</ul>
{/snippet}

<h1>Invoices</h1>
{#if custom === "empty"}
	<Boundary {resource} {shape} {delay} children={rows}>
		{#snippet empty()}<p data-testid="custom-empty">No invoices yet</p>{/snippet}
	</Boundary>
{:else if custom === "error"}
	<Boundary {resource} {shape} {delay} children={rows}>
		{#snippet empty()}<p>none</p>{/snippet}
		{#snippet error(_e: unknown, retry: () => void)}
			<p data-testid="custom-error">Boom <button onclick={retry}>Again</button></p>
		{/snippet}
	</Boundary>
{:else}
	<Boundary {resource} {shape} {delay} children={rows} />
{/if}
<p data-testid="after">after the list</p>

<style>
	.rows { display: grid; gap: var(--ca-boundary-gap, var(--ca-space-2)); margin: 0; padding: 0; list-style: none; }
	.row { block-size: var(--ca-boundary-row, 3rem); }
</style>
