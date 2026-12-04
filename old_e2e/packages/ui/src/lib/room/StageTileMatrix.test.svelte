<script lang="ts">
	import { Mic } from "@lucide/svelte";
	import CallControls from "./CallControls.svelte";
	import CallToggle from "./CallToggle.svelte";
	import StageTile from "./StageTile.svelte";

	const tiles = [
		{ name: "Ana Lima", speaking: true },
		{ name: "Rui Costa", muted: true },
		{ name: "Screen", live: true },
		{ name: "Bia", deafened: true, muted: true, speaking: true },
	];
</script>

<div data-testid="matrix" style="width:520px;padding:12px;display:grid;gap:12px">
	<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
		{#each tiles as t (t.name)}
			<div style="height:120px"><StageTile {...t} video={false} onfullscreen={() => {}} /></div>
		{/each}
	</div>
	<CallControls>
		<CallToggle icon={Mic} label="Microphone" pressed />
		<CallToggle icon={Mic} label="Muted" pressed={false} />
		<CallToggle icon={Mic} label="Leave" danger />
	</CallControls>
</div>
