<!-- Today's run: the route coloured by effort, the runner's place on it, and the clock. -->
<script lang="ts">
	import { Button } from "@codeatlasdev/ui";
	import { Flag, Pause, Play } from "@lucide/svelte";
	import RouteMap from "./RouteMap.svelte";
	import PaceZones from "./PaceZones.svelte";
	import { clock, today, todayKm, todaySeconds, type Segment } from "./data";
	import { progress, type Run } from "./run.svelte";

	let { run }: { run: Run } = $props();
	const at = $derived(progress(run.seconds));
	const segment = $derived(today[at.index] as Segment);
	const live = $derived(run.state === "running" || run.state === "paused");
</script>

<section aria-labelledby="stride-title">
	<div>
		<p class="date">Wednesday 23 December</p>
		<h1 id="stride-title">{run.state === "done" ? "Run done." : `Tempo run, ${todayKm} km`}</h1>
		<p class="sub">
			{#if run.state === "done"}
				{at.km.toFixed(2)} km in {clock(run.seconds)}. Rest tomorrow.
			{:else}
				About {Math.round(todaySeconds / 60)} minutes along the river and back.
			{/if}
		</p>
	</div>

	<RouteMap done={at.km / todayKm} {live} />

	{#if live}
		<div class="live">
			<p class="time" role="timer" aria-label="Elapsed time">{clock(run.seconds)}</p>
			<p class="now">
				<strong>{segment.name}</strong> at {clock(segment.pace)}/km
				<span>{at.km.toFixed(2)} km · {clock(at.left)} left in this part</span>
			</p>
		</div>
	{/if}

	<PaceZones current={live ? at.index : undefined} />

	<div class="stride-actions">
		{#if run.state === "ready"}
			<Button size="lg" fullWidth onclick={run.start}>
				{#snippet leading()}<Play />{/snippet}
				Start run
			</Button>
		{:else if run.state === "done"}
			<Button size="lg" variant="outlined" tone="neutral" fullWidth onclick={run.discard}>Run it again</Button>
		{:else}
			<Button size="lg" variant="outlined" tone="neutral" onclick={run.finish}>
				{#snippet leading()}<Flag />{/snippet}
				Finish
			</Button>
			<div class="stride-grow">
				<Button size="lg" fullWidth onclick={run.state === "running" ? run.pause : run.start}>
					{#snippet leading()}{#if run.state === "running"}<Pause />{:else}<Play />{/if}{/snippet}
					{run.state === "running" ? "Pause" : "Resume"}
				</Button>
			</div>
		{/if}
	</div>
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-4);
	}
	h1,
	p {
		margin: 0;
	}
	h1 {
		font-size: var(--ca-font-size-display-3);
		line-height: var(--ca-display-leading);
		letter-spacing: var(--ca-heading-tracking);
	}
	.date {
		color: var(--ca-brand-text);
		font-weight: var(--ca-font-weight-bold);
	}
	.sub,
	.now span {
		color: var(--ca-text-secondary);
	}
	.live {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-3);
	}
	.time {
		font-size: var(--ca-font-size-display-1);
		font-weight: var(--ca-font-weight-heading);
		font-variant-numeric: tabular-nums;
		line-height: var(--ca-line-height-tight);
	}
	.now span {
		display: block;
		font-variant-numeric: tabular-nums;
	}
	.stride-actions {
		position: sticky;
		bottom: 0;
		display: flex;
		gap: var(--ca-space-3);
		padding-block: var(--ca-space-3) max(var(--ca-space-3), env(safe-area-inset-bottom));
		background: var(--ca-surface-base);
	}
	.stride-grow {
		flex: 1;
	}
</style>
