<script lang="ts">
	import type { HomeProduct } from "~/data/home";

	let { product, file }: { product: HomeProduct; file: string } = $props();
</script>

<section class="behind" aria-labelledby="behind-h">
	<div class="behind__say">
		<h2 id="behind-h">This file is why {product.name} looks like {product.name}.</h2>
		<p>Colour, corners, density and type in one typed object, for light and dark. Pick another product above and the file changes. The library stays the same.</p>
		<a href="/gallery/">See every component</a>
	</div>
	<div class="behind__file" role="region" aria-label="theme.ts of {product.name}">{@html file}</div>
</section>

<style>
	.behind {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: center;
		gap: var(--ca-space-8) var(--ca-space-16);
	}
	h2 {
		--behind-measure: 16ch;
		max-inline-size: var(--behind-measure);
		margin: 0 0 var(--ca-space-5);
		font-size: var(--ca-font-size-h1);
		line-height: var(--ca-line-height-tight);
		text-wrap: balance;
	}
	p {
		max-inline-size: var(--ca-measure);
		margin: 0 0 var(--ca-space-4);
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-lg);
		text-wrap: pretty;
	}
	a {
		display: inline-flex;
		align-items: center;
		min-block-size: var(--ca-touch-target);
		color: var(--ca-text-primary);
		text-underline-offset: var(--ca-space-1);
	}
	.behind__file {
		min-inline-size: 0;
		padding: var(--ca-space-4);
		border-radius: calc(var(--ca-radius-xl) * 1.5);
		background: var(--ca-surface-raised);
		font-variant-numeric: tabular-nums;
	}
	@media (min-width: 900px) {
		.behind {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
</style>
