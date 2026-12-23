<!-- A line drawing of each bag the shop sells. -->
<script lang="ts">
	import type { ProductKind } from "./types";

	let { kind }: { kind: ProductKind } = $props();
	const art: Record<ProductKind, [body: string, trim: string]> = {
		pannier: ["M10 12h28l-2 28H12Z", "M16 12V8h16v4M10 21h28M24 18v7"],
		rolltop: ["M13 14h22v26H13Z", "M13 14l2-6h18l2 6M13 19h22M18 28h12v8H18Z"],
		handlebar: ["M10 18h28a7 7 0 0 1 0 14H10a7 7 0 0 1 0-14Z", "M17 14v22M31 14v22"],
		toptube: ["M7 20h30l5 8v4H7Z", "M14 32v5M32 32v5M12 25h20"],
		tote: ["M10 18h28l-3 22H13Z", "M17 24v-9a7 7 0 0 1 14 0v9"],
		buckle: ["M10 16h18v16H10Z", "M28 20h10v8H28M16 20v8M10 24H6"],
	};
</script>

<svg viewBox="0 0 48 48" aria-hidden="true">
	<path class="body" d={art[kind][0]} />
	<path d={art[kind][1]} />
</svg>

<style>
	svg {
		--relay-art: 3rem;
		flex: none;
		width: var(--relay-art);
		height: var(--relay-art);
		border-radius: var(--ca-radius-sm);
		background: var(--ca-surface-sunken);
		fill: none;
		stroke: var(--ca-text-primary);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.body {
		fill: color-mix(in oklab, var(--ca-brand-main) 28%, transparent);
	}
</style>
