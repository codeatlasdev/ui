<!-- The run as one bar: each part as wide as its distance, taller where it is faster. -->
<script lang="ts">
	import { clock, today } from "./data";

	let { current }: { current?: number | undefined } = $props();
</script>

<ol aria-label="Pace zones">
	{#each today as s, i (s.name)}
		<li class={[s.effort, { current: current === i }]} style:--stride-km={s.km} aria-current={current === i ? "step" : undefined}>
			<span class="bar"></span>
			<strong>{clock(s.pace)}<small>/km</small></strong>
			<span>{s.name}</span>
			<span>{s.km} km</span>
		</li>
	{/each}
</ol>

<style>
	ol {
		--stride-easy: var(--ca-space-3);
		--stride-fast: var(--ca-space-7);
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: var(--ca-space-1);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		flex: var(--stride-km) 1 0;
		flex-direction: column;
		/* Never narrower than its pace: at large text the parts wrap instead of running into each other. */
		min-width: min-content;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.bar {
		height: var(--stride-easy);
		margin-bottom: var(--ca-space-2);
		border-radius: var(--ca-radius-sm);
		background: var(--ca-semantic-info);
	}
	.tempo .bar {
		height: var(--stride-fast);
		background: var(--ca-brand-main);
	}
	strong {
		color: var(--ca-text-primary);
		font-size: var(--ca-font-size-h5);
		font-variant-numeric: tabular-nums;
	}
	small {
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-regular);
	}
	.current strong {
		color: var(--ca-brand-text);
		text-decoration: underline;
	}
</style>
