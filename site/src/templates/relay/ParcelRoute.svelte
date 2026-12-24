<!-- Where the parcel is: a road with four stops, solid up to the current one, dashed ahead. -->
<script lang="ts">
	let { step }: { step: 0 | 1 | 2 | 3 } = $props();
	const stops = ["Paid", "Packed", "Shipped", "Delivered"] as const;
	// Uneven on purpose: "Delivered" is the widest word and ends at the edge, so the third stop stands clear of it.
	const x = (i: number) => [12, 88, 168, 258][i] ?? 0;
	const y = (i: number) => (i % 2 ? 12 : 30);
	const leg = (i: number) => `M${x(i)} ${y(i)} C${(x(i) + x(i + 1)) / 2} ${y(i)} ${(x(i) + x(i + 1)) / 2} ${y(i + 1)} ${x(i + 1)} ${y(i + 1)}`;
</script>

<svg viewBox="0 0 270 58" role="img" aria-label="Parcel status: {stops[step]}">
	{#each [0, 1, 2] as i (i)}
		<path class={["leg", { done: i < step }]} d={leg(i)} />
	{/each}
	{#each stops as stop, i (stop)}
		<circle class={{ done: i <= step }} cx={x(i)} cy={y(i)} r={i === step ? 9 : 5} />
		<text class={{ now: i === step }} x={i === 3 ? 270 : x(i)} y="54" text-anchor={i === 0 ? "start" : i === 3 ? "end" : "middle"}>{stop}</text>
	{/each}
</svg>

<style>
	svg {
		--relay-road: 3;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.leg {
		fill: none;
		stroke: var(--ca-outline-strong);
		stroke-width: var(--relay-road);
		stroke-dasharray: 3 7;
		stroke-linecap: round;
	}
	.leg.done {
		stroke: var(--ca-brand-main);
		stroke-dasharray: none;
	}
	circle {
		fill: var(--ca-surface-base);
		stroke: var(--ca-outline-strong);
		stroke-width: var(--relay-road);
	}
	circle.done {
		fill: var(--ca-brand-main);
		stroke: var(--ca-brand-main);
	}
	text {
		fill: var(--ca-text-secondary);
		font-size: var(--ca-font-size-caption);
	}
	text.now {
		fill: var(--ca-text-primary);
		font-weight: var(--ca-font-weight-bold);
	}
</style>
