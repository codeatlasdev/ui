<script lang="ts">
	import { ThemeToggle, Toaster } from "@codeatlasdev/ui";
	import Mark from "./Mark.svelte";
	import Plan from "./Plan.svelte";
	import TodayRun from "./TodayRun.svelte";
	import Week from "./Week.svelte";
	import { createRun, progress } from "./run.svelte";

	const run = createRun();
</script>

<div class="stride">
	<header>
		<Mark />
		<strong>Stride</strong>
		<span class="stride-who">Maya, week 4 of 16</span>
		<span class="stride-toggle"><ThemeToggle /></span>
	</header>
	<main id="main">
		<div class="stride-today"><TodayRun {run} /></div>
		<div class="stride-week"><Week result={run.state === "done" ? Math.round(progress(run.seconds).km * 10) / 10 : undefined} /></div>
		<div class="stride-plan"><Plan /></div>
	</main>
</div>
<Toaster position="top-center" />

<style>
	.stride {
		--stride-page: 76rem;
		min-height: var(--ca-vh);
		background: var(--ca-surface-base);
	}
	header,
	main {
		max-width: var(--stride-page);
		margin-inline: auto;
		padding-inline: var(--ca-space-4);
	}
	header {
		display: flex;
		align-items: center;
		gap: var(--ca-space-2);
		padding-block: var(--ca-space-3);
	}
	strong {
		font-size: var(--ca-font-size-h4);
		font-weight: var(--ca-font-weight-heading);
		letter-spacing: var(--ca-heading-tracking);
	}
	.stride-who {
		color: var(--ca-text-secondary);
		white-space: nowrap;
	}
	.stride-toggle {
		margin-left: auto;
	}
	main {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-8);
		padding-bottom: var(--ca-space-8);
	}
	@media (min-width: 900px) {
		main {
			grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
			align-items: start;
		}
		.stride-today {
			grid-row: span 2;
		}
	}
</style>
