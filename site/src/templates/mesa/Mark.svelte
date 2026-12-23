<!-- Mesa's mark: a round table with four chairs, seen from above. -->
<script lang="ts">
	let { size = "var(--ca-space-7)" }: { size?: string } = $props();
</script>

<svg viewBox="0 0 32 32" width="32" height="32" style:width={size} style:height={size} aria-hidden="true">
	<circle cx="16" cy="16" r="7.5" />
	<path d="M12.5 3.5h7M12.5 28.5h7M3.5 12.5v7M28.5 12.5v7" />
</svg>

<style>
	svg {
		--mesa-mark: 4.5;
		flex: none;
		fill: none;
		stroke: var(--ca-text-primary);
		stroke-width: var(--mesa-mark);
		stroke-linecap: round;
	}
	circle {
		fill: var(--ca-brand-main);
		stroke: var(--ca-brand-main);
	}
</style>
