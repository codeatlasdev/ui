<script lang="ts">
	import VirtualList, { type VirtualListHandle } from "./VirtualList.svelte";

	interface Row {
		id: number;
		lines: number;
	}
	interface Props {
		initial?: number;
		height?: string;
		follow?: boolean;
		days?: boolean;
		sticky?: boolean;
		onatbottomchange?: (atBottom: boolean) => void;
		onrangechange?: (range: { first: number; last: number }) => void;
	}
	let { initial = 0, height = "320px", follow = true, days = false, sticky = false, onatbottomchange, onrangechange }: Props = $props();

	// Variable heights (1 to 3 lines) so measured sizes differ from the estimate.
	const row = (id: number): Row => ({ id, lines: 1 + (Math.abs(id) % 3) });
	const day = (r: Row) => Math.floor(r.id / 10);

	// svelte-ignore state_referenced_locally
	let items = $state<Row[]>(Array.from({ length: initial }, (_, i) => row(i + 1)));
	let oldest = 1;
	// svelte-ignore state_referenced_locally
	let newest = initial;
	let list = $state<VirtualListHandle>();

	export const scrollToKey: VirtualListHandle["scrollToKey"] = (k, o) => list!.scrollToKey(k, o);
	export const scrollToBottom: VirtualListHandle["scrollToBottom"] = (o) => list!.scrollToBottom(o);
	export const isAtBottom = () => list!.isAtBottom();
	export function append(n = 1) {
		items = [...items, ...Array.from({ length: n }, () => row(++newest))];
	}
	export function prepend(n = 1) {
		const older = Array.from({ length: n }, () => row(--oldest));
		items = [...older.reverse(), ...items];
	}
</script>

<VirtualList
	bind:this={list}
	{items}
	getKey={(r) => r.id}
	label="Messages"
	{height}
	{follow}
	{onatbottomchange}
	{onrangechange}
	{...days ? { separated: (p: Row | undefined, n: Row) => !p || day(p) !== day(n), stickySeparators: sticky } : {}}
>
	{#snippet item(r)}
		<div data-key={r.id} class="row" style="padding: 4px 8px">
			<span>Message {r.id}</span>
			{#each { length: r.lines - 1 } as _}<br />{/each}
		</div>
	{/snippet}
	{#snippet separator(_prev, next)}
		<div data-sep={day(next)} style="height: 28px; padding: 4px 8px">Day {day(next)}</div>
	{/snippet}
</VirtualList>
