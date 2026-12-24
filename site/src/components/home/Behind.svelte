<script lang="ts">
	import { untrack } from "svelte";
	import type { HomeProduct } from "~/data/home";

	let { product, file }: { product: HomeProduct; file: string } = $props();

	// The file that came with the page is simply there; one that was picked comes in.
	const first = untrack(() => product.id);
	let swapped = $state(false);
	$effect.pre(() => {
		if (product.id !== first) swapped = true;
	});
</script>

<section class="behind lit" aria-labelledby="behind-h">
	<div class="behind__say">
		<h2 id="behind-h">This file is why {product.name} looks like {product.name}.</h2>
		<p>Colour, corners, density and type in one typed object, for light and dark. Pick another product above and the file changes. The library stays the same.</p>
		<a href="/gallery/">See every component</a>
	</div>
	<div class="behind__file" role="region" aria-label="theme.ts of {product.name}">
		{#key product.id}<div class={["behind__code", swapped && "behind__code--in"]}>{@html file}</div>{/key}
	</div>
</section>

<style>
	.behind {
		--site-light: var(--product);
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
		/* In the light of the product the file makes. */
		background: color-mix(in oklab, var(--product) 9%, var(--ca-surface-raised));
		font-variant-numeric: tabular-nums;
		transition: background-color var(--ca-paint-fast) var(--ca-ease-standard);
	}
	.behind__code--in {
		animation: file-in var(--ca-duration-base) var(--ca-ease-decelerate);
	}
	@keyframes file-in {
		from {
			opacity: 0.2;
			transform: translateY(var(--ca-space-2));
		}
	}
	@media (min-width: 900px) {
		.behind {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
</style>
