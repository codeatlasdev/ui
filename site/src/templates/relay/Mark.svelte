<!-- Relay's mark: a baton passed from one runner's track to the next. -->
<script lang="ts">
	let { size = "var(--ca-space-7)" }: { size?: string } = $props();
</script>

<svg viewBox="0 0 32 32" width="32" height="32" style:width={size} style:height={size} aria-hidden="true">
	<path class="from" d="M4 25 L13 16" />
	<path class="to" d="M19 16 L28 7" />
	<path class="baton" d="M11.5 22.5 L20.5 9.5" />
</svg>

<style>
	svg {
		--relay-stroke: 6.5;
		flex: none;
		fill: none;
		stroke-linecap: round;
		stroke-width: var(--relay-stroke);
	}
	.from,
	.to {
		stroke: var(--ca-text-primary);
	}
	.baton {
		stroke: var(--ca-brand-main);
	}
</style>
