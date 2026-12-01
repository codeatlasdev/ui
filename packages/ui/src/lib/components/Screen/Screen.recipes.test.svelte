<script lang="ts">
	import Card from "../Card/Card.svelte";
	import EmptyState from "../EmptyState/EmptyState.svelte";
	import Kanban, { type KanbanColumn } from "../Kanban/Kanban.svelte";
	import TextField from "../TextField/TextField.svelte";
	import { createResource } from "../../resource/resource.svelte.js";
	import Screen, { type ScreenDecision, type ScreenKind } from "./Screen.svelte";

	type Row = { id: string; name: string; note: string };
	export type RecipeState = "empty" | "short" | "full" | "error" | "loading";

	interface Props {
		kind: ScreenKind;
		state?: RecipeState;
		/** The width of the frame the screen sits in; the viewport is not what decides the panes. */
		width?: string;
		selected?: string | null;
		step?: number;
		seen?: ScreenDecision[][];
	}
	let { kind, state = "full", width = "100%", selected = $bindable(null), step = $bindable(0), seen = [] }: Props = $props();

	const rows = (n: number): Row[] =>
		Array.from({ length: n }, (_, i) => ({
			id: `r${i + 1}`,
			name: `Renewal ${i + 1} of Acme Corp`,
			note: "Next step: send the revised proposal to the buyer.",
		}));
	const load = (): Promise<Row[]> =>
		state === "loading"
			? new Promise(() => {})
			: state === "error"
				? Promise.reject(new Error("The server did not answer"))
				: Promise.resolve(state === "empty" ? [] : state === "short" ? rows(2) : rows(14));
	// svelte-ignore state_referenced_locally
	const resource = createResource<Row[]>(load);

	const columns = (data: Row[]): KanbanColumn<Row>[] => [
		{ id: "new", label: "New", items: data.slice(0, 5) },
		{ id: "talking", label: "Talking", items: data.slice(5, 9) },
		{ id: "won", label: "Won", items: data.slice(9) },
	];
	const action = (id: string, label: string) => ({ id, label, run: () => {} });
</script>

{#snippet list(data: Row[])}
	<ul class="rows">
		{#each data ?? [] as r (r.id)}<li><strong>{r.name}</strong><span>{r.note}</span></li>{/each}
	</ul>
{/snippet}

{#snippet properties()}
	<Card title="Properties"><p>Owner: Ana Souza. Stage: negotiation.</p></Card>
{/snippet}
{#snippet activity()}
	<Card title="Activity"><p>Proposal sent on Monday.</p></Card>
{/snippet}
{#snippet panel()}
	<blockquote class="auth-quote"><p class="auth-quote__text">One place for every deal.</p></blockquote>
{/snippet}

<div style="width:{width}" data-testid="frame">
	{#if kind === "master-detail"}
		<Screen
			{kind}
			{resource}
			entity={{ title: "Inbox", type: "Conversations" }}
			primary={action("new", "New message")}
			secondary={[action("export", "Export")]}
			bind:selected
			detailTitle={selected ?? ""}
			aside={properties}
			ondecisions={(d) => seen.push(d)}
		>
			{#snippet master(data: Row[])}
				<ul class="rows">
					{#each data ?? [] as r (r.id)}
						<li><button type="button" class="pick" onclick={() => (selected = r.id)}>{r.name}</button></li>
					{/each}
				</ul>
			{/snippet}
			{#snippet detail()}
				<article class="thread"><p>Thread {selected}</p></article>
			{/snippet}
			{#snippet unselected()}<EmptyState title="Select a conversation" />{/snippet}
		</Screen>
	{:else if kind === "board"}
		<Screen {kind} {resource} entity={{ title: "Pipeline" }} primary={action("new", "New deal")} ondecisions={(d) => seen.push(d)}>
			{#snippet children(data: Row[])}
				<Kanban columns={columns(data ?? [])} getId={(c: Row) => c.id} label="Deals" emptyColumns="show">
					{#snippet card(item: Row)}<span>{item.name}</span>{/snippet}
				</Kanban>
			{/snippet}
		</Screen>
	{:else if kind === "wizard"}
		<Screen
			{kind}
			{resource}
			entity={{ title: "New deal" }}
			primary={action("next", "Continue")}
			secondary={[action("back", "Back")]}
			steps={[{ label: "Company" }, { label: "Contact" }, { label: "Review" }]}
			bind:step
			ondecisions={(d) => seen.push(d)}
		>
			{#snippet children(data: Row[])}
				<TextField label="Company" value={data?.[0]?.name ?? ""} />
			{/snippet}
		</Screen>
	{:else if kind === "auth"}
		<Screen
			{kind}
			{resource}
			entity={{ title: "Sign in", type: "Welcome back" }}
			brand={{ name: "Acme" }}
			primary={action("sign-in", "Sign in")}
			aside={panel}
			ondecisions={(d) => seen.push(d)}
		>
			{#snippet children(data: Row[])}
				<TextField label="Email" value={data?.[0]?.id ?? ""} />
			{/snippet}
		</Screen>
	{:else if kind === "form" || kind === "settings" || kind === "focus"}
		<Screen
			{kind}
			{resource}
			entity={{ title: kind === "form" ? "Edit deal" : kind === "settings" ? "Workspace settings" : "Review proposal" }}
			primary={action("save", "Save")}
			secondary={[action("export", "Export")]}
			aside={kind === "focus" ? undefined : properties}
			ondecisions={(d) => seen.push(d)}
		>
			{#snippet children(data: Row[])}
				<Card title="Details"><TextField label="Name" value={data?.[0]?.name ?? ""} />{@render list(data ?? [])}</Card>
			{/snippet}
		</Screen>
	{:else}
		<Screen
			{kind}
			{resource}
			entity={{ title: "Renewal of Acme Corp", type: "Deal" }}
			primary={action("save", "Save")}
			secondary={[action("export", "Export"), action("share", "Share")]}
			destructive={[{ ...action("delete", "Delete deal"), confirm: "Delete this deal?" }]}
			aside={properties}
			feed={kind === "record" || kind === "dashboard" ? activity : undefined}
			ondecisions={(d) => seen.push(d)}
		>
			{#snippet children(data: Row[])}{@render list(data ?? [])}{/snippet}
		</Screen>
	{/if}
</div>

<style>
	.rows { display: grid; gap: var(--ca-space-2); margin: 0; padding: 0; list-style: none; }
	.rows li { display: grid; gap: var(--ca-space-1); }
	.pick { text-align: start; min-height: var(--ca-touch-target); }
</style>
