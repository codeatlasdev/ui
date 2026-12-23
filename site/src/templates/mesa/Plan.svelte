<!-- The room from above: windows, bar, pass and terrace, and every table with its chairs. -->
<script lang="ts">
	import TableShape from "./TableShape.svelte";
	import type { Floor } from "./floor.svelte";
	import { fits } from "./seating";

	let { floor }: { floor: Floor } = $props();
	const options = $derived(floor.party ? fits(floor.tables, floor.party) : []);

	function press(id: number) {
		const t = floor.tables.find((x) => x.id === id);
		if (!t) return;
		if (!floor.party) floor.select(floor.selected?.id === id ? null : id);
		else if (options.includes(t)) floor.seat(t);
	}
</script>

<div class="plan">
	<svg viewBox="0 0 360 470" aria-hidden="true">
		<rect class="floor" x="0" y="0" width="360" height="340" rx="16" />
		<rect class="floor terrace" x="0" y="350" width="360" height="120" rx="16" />
		<path class="window" d="M3 34 V88 M3 109 V163 M3 184 V238 M3 259 V313" />
		<rect class="counter" x="312" y="232" width="36" height="100" rx="4" />
		<text x="334" y="282" transform="rotate(90 334 282)">Bar</text>
		<text x="215" y="334">Door</text>
		<text x="200" y="22">Kitchen pass</text>
		<path class="pass" d="M150 3 H250" />
		<text x="24" y="460">Terrace</text>
	</svg>
	{#each floor.tables as t (t.id)}
		<TableShape
			table={t}
			selected={floor.selected?.id === t.id}
			match={options.includes(t)}
			best={options[0]?.id === t.id}
			dim={floor.party !== null && !options.includes(t)}
			onpress={() => press(t.id)}
		/>
	{/each}
</div>

<style>
	.plan {
		--mesa-above: 18rem;
		--mesa-plan-min: 22rem;
		position: relative;
		width: 100%;
		max-width: clamp(var(--mesa-plan-min), calc((var(--ca-vh) - var(--mesa-above)) * 360 / 470), 38rem);
		aspect-ratio: 360 / 470;
		margin-inline: auto;
		container-type: inline-size;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: none;
	}
	.floor {
		fill: color-mix(in oklab, var(--ca-text-primary) 7%, var(--ca-surface-base));
	}
	.terrace {
		opacity: 0.6;
	}
	.window {
		stroke: color-mix(in oklab, var(--ca-semantic-info) 45%, var(--ca-surface-sunken));
		stroke-width: 6;
		stroke-linecap: round;
	}
	.pass {
		stroke: var(--ca-brand-main);
		stroke-width: 6;
	}
	.counter {
		fill: var(--ca-action-selected);
	}
	text {
		fill: var(--ca-text-secondary);
		font-size: var(--ca-font-size-caption);
		text-anchor: middle;
	}
</style>
