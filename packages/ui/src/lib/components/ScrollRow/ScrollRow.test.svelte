<script lang="ts">
	import Chip from "../Chip/Chip.svelte";
	import ScrollRow from "./ScrollRow.svelte";
	import ScrollRowDivider from "./ScrollRowDivider.svelte";
	import ScrollRowGroup from "./ScrollRowGroup.svelte";

	let {
		raw = false,
		fade = true,
		few = false,
		active = $bindable("Todas"),
	}: { raw?: boolean; fade?: boolean; few?: boolean; active?: string } = $props();
	const views = $derived(few ? ["Todas", "Hoje"] : ["Todas", "Hoje", "Semana", "Mês", "Atrasadas", "Sem dono"]);
	const lists = $derived(few ? [] : ["Vendas", "Suporte", "Financeiro", "Jurídico", "Compras", "Logística", "RH", "Produto"]);
</script>

<div style="width:100%;padding:12px 0">
	{#if raw}
		<!-- The hand-made strip of the report: the child is as wide as the scroller and the group shrinks. -->
		<div data-testid="raw" style="display:flex;overflow-x:auto">
			<div style="display:flex;width:100%;align-items:center">
				<div class="raw-group" style="display:flex;gap:6px;min-width:0">
					{#each views as l (l)}<Chip label={l} onclick={() => {}} />{/each}
				</div>
				<span style="width:1px;height:28px;background:gray;margin:0 6px"></span>
				<div class="raw-group" style="display:flex;gap:6px;min-width:0">
					{#each lists as l (l)}<Chip label={l} onclick={() => {}} />{/each}
				</div>
			</div>
		</div>
	{:else}
		<ScrollRow label="Visões" {fade}>
			<ScrollRowGroup label="Visões salvas">
				{#each views as l (l)}<Chip label={l} selected={active === l} onclick={() => (active = l)} />{/each}
			</ScrollRowGroup>
			{#if lists.length}
				<ScrollRowDivider />
				<ScrollRowGroup label="Listas">
					{#each lists as l (l)}<Chip label={l} selected={active === l} onclick={() => (active = l)} />{/each}
					<button type="button" class="plain" aria-label="Nova lista">+</button>
				</ScrollRowGroup>
			{/if}
		</ScrollRow>
	{/if}
</div>

<style>
	/* Any control may promise a 44px touch area through an overhang, as Chip does; the row must not clip it. */
	.plain { height: 28px; min-width: 28px; position: relative; }
	@media (pointer: coarse) {
		.plain::after {
			content: "";
			position: absolute;
			top: 50%;
			left: 50%;
			width: max(100%, var(--ca-touch-target));
			height: max(100%, var(--ca-touch-target));
			translate: -50% -50%;
		}
	}
</style>
