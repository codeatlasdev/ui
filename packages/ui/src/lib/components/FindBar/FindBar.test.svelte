<script lang="ts">
	import FindBar from "./FindBar.svelte";

	let {
		open = false,
		onjump,
		onescape,
	}: { open?: boolean; onjump?: (key: string | number) => void; onescape?: () => void } = $props();
	const texts = [
		{ key: 1, text: "Olá João" },
		{ key: 2, text: "nothing here" },
		// Not in the DOM: a windowed list has not mounted it.
		{ key: 3, text: "joao and JOAO" },
	];
	let container = $state<HTMLElement | null>(null);
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && !e.defaultPrevented && onescape?.()} />

<FindBar {texts} {container} {onjump} bind:open />
<div bind:this={container} tabindex="-1" role="log" aria-label="Messages">
	<p data-ca-find-key="1">Olá <b>Jo</b>ão</p>
	<p data-ca-find-key="2">nothing here</p>
</div>
