<script lang="ts">
	import Timeline from "./Timeline.svelte";

	let { collapsible = false }: { collapsible?: boolean } = $props();
	const items = [
		{ label: "Deploy", meta: "2 min", kind: "ok" },
		{ label: "Rollback", kind: "bad", collapsible: true },
	];
</script>

<Timeline {items} {collapsible}>
	{#snippet label(item)}{item.label} <em data-testid="badge">{item.kind}</em>{/snippet}
	{#snippet meta(item)}<strong data-testid="meta-{item.kind}">{item.meta ?? "-"}</strong>{/snippet}
	{#snippet detail(item)}<p>Body of {item.label}</p>{/snippet}
</Timeline>
