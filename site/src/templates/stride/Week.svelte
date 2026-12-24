<!-- The week as a rhythm: a bar per run, a dot per rest day. -->
<script lang="ts">
	import { week } from "./data";

	/** Kilometres actually run today, once the run is saved. */
	let { result }: { result?: number | undefined } = $props();
	const done = $derived(result !== undefined);
	const days = $derived(
		week.map((d) => (result !== undefined && d.state === "today" ? { ...d, km: result, state: "done" as const } : d))
	);
	const total = week.reduce((sum, d) => sum + d.km, 0);
	const ran = $derived(Math.round(days.reduce((sum, d) => sum + (d.state === "done" ? d.km : 0), 0) * 10) / 10);
	const longest = Math.max(...week.map((d) => d.km));
</script>

<section aria-labelledby="stride-week">
	<h2 id="stride-week">This week</h2>
	<p><strong>{ran}</strong> of {total} km run</p>
	<ol>
		{#each days as d (d.day)}
			<li class={d.state} aria-label="{d.day} {d.date} December: {d.name}{d.state !== 'rest' ? `, ${d.km} km, ${d.state === 'done' ? 'done' : 'to run'}` : ''}">
				<span class="column" aria-hidden="true">
					{#if d.state !== "rest"}
						<span class="km">{d.km}</span>
						<span class="bar" style:--stride-share={d.km / longest}></span>
					{:else}
						<span class="rest-dot"></span>
					{/if}
				</span>
				<span aria-hidden="true">{d.day}</span>
			</li>
		{/each}
	</ol>
	<p class="next">{done ? "Next: easy 5 km on Friday." : "Then rest on Thursday, easy 5 km on Friday, 14 km on Sunday."}</p>
</section>

<style>
	h2,
	p {
		margin: 0;
	}
	h2 {
		font-size: var(--ca-font-size-h3);
	}
	p {
		color: var(--ca-text-secondary);
	}
	p strong {
		color: var(--ca-text-primary);
		font-size: var(--ca-font-size-h2);
		font-variant-numeric: tabular-nums;
	}
	ol {
		--stride-chart: 10rem;
		--stride-bar: var(--ca-space-5);
		display: grid;
		/* Seven days in a row; at large text the week takes two rows rather than printing one day over the next. */
		grid-template-columns: repeat(auto-fit, minmax(2.6em, 1fr));
		gap: var(--ca-space-2);
		margin: var(--ca-space-4) 0;
		padding: 0;
		list-style: none;
		text-align: center;
	}
	li {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-2);
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-caption);
	}
	.column {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		align-items: center;
		gap: var(--ca-space-1);
		height: var(--stride-chart);
	}
	.km {
		color: var(--ca-text-primary);
		font-weight: var(--ca-font-weight-bold);
	}
	.bar {
		width: var(--stride-bar);
		height: calc(var(--stride-share) * (var(--stride-chart) - var(--ca-space-6)));
		border: var(--ca-border-width-strong) dashed var(--ca-edge-boundary);
		border-radius: var(--ca-radius-pill);
	}
	.done .bar {
		border-style: solid;
		border-color: var(--ca-text-primary);
		background: var(--ca-text-primary);
	}
	.today .bar {
		border-style: solid;
		border-color: var(--ca-brand-main);
		background: var(--ca-brand-main);
	}
	.today {
		color: var(--ca-brand-text);
		font-weight: var(--ca-font-weight-bold);
	}
	.rest-dot {
		width: var(--ca-space-2);
		height: var(--ca-space-2);
		border-radius: var(--ca-radius-pill);
		background: var(--ca-outline-strong);
	}
</style>
