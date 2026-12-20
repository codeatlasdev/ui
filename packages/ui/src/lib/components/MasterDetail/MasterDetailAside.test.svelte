<script lang="ts">
	import { untrack } from "svelte";
	import EmptyState from "../EmptyState/EmptyState.svelte";
	import MasterDetail from "./MasterDetail.svelte";

	interface Props {
		selected?: string | null;
		asideOpen?: boolean;
		width?: string;
		reserve?: boolean;
		resizable?: boolean;
		persist?: string;
		withAside?: boolean;
		withHeader?: boolean;
		withAsideEmpty?: boolean;
	}
	let {
		selected = $bindable(null),
		asideOpen = $bindable(),
		width = "1440px",
		reserve,
		resizable = false,
		persist,
		withAside = true,
		withHeader = false,
		withAsideEmpty = false,
	}: Props = $props();
	let mode = $state<"one" | "two" | "three">("two");
	let resized = $state(0);
	let mounts = $state(0);
	const rows = ["maria", "joao"];
	function counted() {
		untrack(() => mounts++);
	}
</script>

<div style="width:{width};height:500px" data-testid="frame">
	{#snippet side()}
		<div data-testid="contact" {@attach counted}><button type="button">Call</button></div>
	{/snippet}
	{#snippet head()}
		<span data-testid="identity">Maria · online</span>
		<button type="button">Call Maria</button>
	{/snippet}
	{#snippet today()}<p data-testid="today">Today: 3 tasks</p>{/snippet}
	<MasterDetail
		detailHeader={withHeader ? head : undefined}
		asideEmpty={withAsideEmpty ? today : undefined}
		aside={withAside ? side : undefined}
		bind:selected
		bind:asideOpen
		bind:mode
		{reserve}
		{resizable}
		{persist}
		onresize={(px) => (resized = px)}
		detailTitle={selected ? `Chat ${selected}` : ""}
		asideTitle="Contact"
		listWidth="360px"
		asideWidth="340px"
		detailMin="400px"
	>
		{#snippet master()}
			<ul style="margin:0;padding:0;list-style:none">
				{#each rows as id (id)}
					<li><button type="button" onclick={() => (selected = id)}>Open {id}</button></li>
				{/each}
			</ul>
		{/snippet}
		{#snippet detail()}
			<div data-testid="thread"><input aria-label="Reply" /></div>
		{/snippet}
		{#snippet empty()}
			<EmptyState title="Select a conversation" />
		{/snippet}
	</MasterDetail>
</div>
<button type="button" onclick={() => (asideOpen = true)}>Open context</button>
<output data-testid="mode">{mode}</output>
<output data-testid="aside-open">{String(asideOpen)}</output>
<output data-testid="mounts">{mounts}</output>
<output data-testid="resized">{resized}</output>
