<script lang="ts">
	import { SegmentedControl, ThemeToggle, Toaster } from "@codeatlasdev/ui";
	import Arrivals from "./Arrivals.svelte";
	import Counts from "./Counts.svelte";
	import Mark from "./Mark.svelte";
	import Plan from "./Plan.svelte";
	import TableBar from "./TableBar.svelte";
	import { Floor } from "./floor.svelte";

	const floor = new Floor();
	let view = $state<"plan" | "arrivals">("plan");
	const views = $derived([
		{ value: "plan" as const, label: "Floor" },
		{ value: "arrivals" as const, label: `Arrivals ${floor.arrivals.length}` },
	]);
</script>

<div class="mesa">
	<header>
		<Mark />
		<strong>Mesa</strong>
		<span class="mesa-when">Wed 23 Dec, 20:05</span>
		<span class="mesa-toggle"><ThemeToggle /></span>
	</header>
	<main id="main" data-view={view}>
		<div class="mesa-switch">
			<SegmentedControl bind:value={view} items={views} fullWidth aria-label="View" />
		</div>
		<section class="mesa-room" aria-label="Floor">
			<Counts tables={floor.tables} />
			<TableBar {floor} />
			<Plan {floor} />
		</section>
		<section class="mesa-door" aria-label="Arrivals">
			<Arrivals {floor} onchoose={() => (view = "plan")} />
		</section>
	</main>
</div>
<Toaster position="bottom-center" />

<style>
	.mesa {
		--mesa-page: 80rem;
		--mesa-door: 24rem;
		min-height: var(--ca-vh);
		background: var(--ca-surface-base);
	}
	header {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
		padding: var(--ca-space-2) var(--ca-space-4);
	}
	strong {
		font-size: var(--ca-font-size-h3);
	}
	.mesa-when {
		color: var(--ca-text-secondary);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.mesa-toggle {
		margin-left: auto;
	}
	main {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-4);
		max-width: var(--mesa-page);
		margin-inline: auto;
		padding: var(--ca-space-4);
	}
	.mesa-room {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-3);
		min-width: 0;
	}
	@media (max-width: 899.98px) {
		main[data-view="plan"] .mesa-door,
		main[data-view="arrivals"] .mesa-room {
			display: none;
		}
	}
	@media (min-width: 900px) {
		main {
			display: grid;
			grid-template-columns: minmax(0, 1fr) var(--mesa-door);
			gap: var(--ca-space-8);
			align-items: start;
		}
		.mesa-switch {
			display: none;
		}
	}
</style>
