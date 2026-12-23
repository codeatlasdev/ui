<!-- Stride's mark: three footfalls that lengthen as the runner picks up pace. -->
<script lang="ts">
	let { size = "var(--ca-space-7)" }: { size?: string } = $props();
</script>

<svg viewBox="0 0 32 32" width="32" height="32" style:width={size} style:height={size} aria-hidden="true">
	<path d="M4 26 h3" />
	<path d="M10 19 h8" />
	<path class="lead" d="M14 10 h14" />
</svg>

<style>
	svg {
		--stride-mark: 6;
		flex: none;
		fill: none;
		stroke: var(--ca-text-primary);
		stroke-width: var(--stride-mark);
		stroke-linecap: round;
	}
	.lead {
		stroke: var(--ca-brand-main);
	}
</style>
