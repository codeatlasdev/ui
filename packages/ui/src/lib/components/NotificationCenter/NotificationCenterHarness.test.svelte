<script lang="ts">
	import NotificationCenter, { type NotificationCenterItem } from "./NotificationCenter.svelte";
	import type { SoundProp } from "../../utils/sound-bus.js";

	let {
		sound,
		filter = $bindable("all"),
		open = $bindable(false),
		empty = false,
	}: {
		sound?: SoundProp;
		filter?: "all" | "unread" | "archived";
		open?: boolean;
		empty?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	let items = $state<NotificationCenterItem[]>(
		empty
			? []
			: [
					{ id: "a", title: "Ana replied", body: "See the thread", time: "2 min", read: false },
					{ id: "b", title: "Build passed", time: "1 h", read: false, href: "#build" },
					{ id: "c", title: "Weekly digest", time: "1 d", read: true },
					{ id: "d", title: "Old invite", time: "3 d", read: false, archived: true },
				]
	);
	let calls = $state<string[]>([]);

	$effect(() => {
		(globalThis as { __nc?: unknown }).__nc = {
			add: (title = "New message") => items.unshift({ id: `n${items.length}`, title, read: false }),
			calls: () => calls,
		};
	});
</script>

<NotificationCenter
	notifications={items}
	bind:filter
	bind:open
	{sound}
	onmarkall={() => {
		calls.push("markall");
		for (const n of items) n.read = true;
	}}
	onread={(id) => {
		calls.push(`read:${id}`);
		const n = items.find((i) => i.id === id);
		if (n) n.read = true;
	}}
	onarchive={(id) => {
		calls.push(`archive:${id}`);
		const n = items.find((i) => i.id === id);
		if (n) n.archived = true;
	}}
>
	{#snippet settings()}<label><input type="checkbox" /> Sound</label>{/snippet}
</NotificationCenter>
