<script lang="ts">
	// The product in its place: a picture in its light, the running app on it, and the row that picks another one.
	import { ArrowUpRight } from "@lucide/svelte";
	import { untrack } from "svelte";
	import type { HomeProduct } from "~/data/home";
	import Stage from "./Stage.svelte";
	import World from "./World.svelte";
	import type { WorldId } from "./worlds";

	interface Props {
		products: HomeProduct[];
		id: WorldId;
	}
	let { products, id = $bindable() }: Props = $props();
	const product = $derived(products.find((p) => p.id === id) ?? products[0]);

	/** The places on the page: the first one, and each that was picked or is about to be. */
	let near = $state<WorldId[]>(untrack(() => [products[0].id]));
	let loaded = $state<WorldId[]>([]);
	/** The place in view: the picked one once its picture is there, the one before it until then. */
	let shown = $state<WorldId>(untrack(() => products[0].id));

	function bring(world: WorldId) {
		if (!near.includes(world)) near.push(world);
	}
	/** The first product is there with the page; one that was picked comes in. */
	let picked = $state(false);
	function pick(world: WorldId, button: HTMLElement) {
		// Where the ground of the picked name is now: it travels from there (`pill-travel`).
		const from = button.parentElement?.querySelector("[aria-pressed='true']")?.getBoundingClientRect();
		const to = button.getBoundingClientRect();
		if (from) {
			button.style.setProperty("--from-x", `${from.x - to.x}px`);
			button.style.setProperty("--from-y", `${from.y - to.y}px`);
			button.style.setProperty("--from-w", `${from.width / to.width}`);
		}
		picked = true;
		id = world;
		bring(world);
		if (loaded.includes(world)) shown = world;
	}
	function arrived(world: WorldId) {
		loaded.push(world);
		if (world === id) shown = world;
	}
</script>

<div class="place product-tint">
	{#each near as world (world)}
		<div class="world" data-on={world === shown ? "" : undefined}><World id={world} onload={() => arrived(world)} sizes="(min-width: 1440px) 1360px, 94vw" first={world === products[0].id} /></div>
	{/each}
	<div class="pick" role="group" aria-label="Products">
		{#each products as p (p.id)}
			<button type="button" aria-pressed={p.id === id} onclick={(e) => pick(p.id, e.currentTarget)} onpointerenter={() => bring(p.id)} onfocus={() => bring(p.id)}>
				<i style="--product:{p.color}"></i>{p.name}<small>{p.noun}</small>
			</button>
		{/each}
	</div>
	<a class="product" href={product.route}>
		{#key product.id}<Stage route={product.route} enter={picked} />{/key}
		<span class="open">Open {product.name}, a {product.noun} <ArrowUpRight aria-hidden="true" /></span>
	</a>
</div>

<style>
	.place {
		position: relative;
		overflow: clip;
		border-radius: calc(var(--ca-radius-xl) * 1.5);
	}
	.world {
		--home-fade: calc(var(--ca-duration-slow) * 2);
		position: absolute;
		inset: 0;
		opacity: 0;
		transition: opacity var(--home-fade) var(--ca-ease-standard);
	}
	.world[data-on] {
		opacity: 1;
	}
	.product {
		position: relative;
		display: block;
	}
	.pick {
		position: absolute;
		z-index: 1;
		inset-block-start: var(--ca-space-5);
		inset-inline: 0;
		display: flex;
		/* With the text at 200% the five names take two rows. */
		flex-wrap: wrap;
		justify-content: center;
		inline-size: fit-content;
		max-inline-size: calc(100% - var(--ca-space-5) * 2);
		margin-inline: auto;
		padding: var(--ca-space-1);
		border-radius: calc(var(--ca-touch-target) / 2 + var(--ca-space-1));
		background: var(--ca-surface-raised);
		box-shadow: var(--ca-shadow-md);
	}
	.pick button {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-2);
		min-block-size: var(--ca-control-height-lg);
		padding-inline: var(--ca-space-4);
		border: 0;
		border-radius: var(--ca-radius-pill);
		background: none;
		color: var(--ca-text-secondary);
		font: inherit;
		font-weight: var(--ca-font-weight-medium);
		position: relative;
		transition: scale var(--ca-duration-fast) var(--ca-ease-standard), opacity var(--ca-duration-fast) var(--ca-ease-standard);
	}
	.pick button:hover {
		color: var(--ca-text-primary);
	}
	.pick button[aria-pressed="true"] {
		color: var(--ca-surface-base);
		/* Only the picked name fades, late: the one left behind would be light on light. */
		transition: color var(--ca-duration-base) var(--ca-ease-accelerate), scale var(--ca-duration-fast) var(--ca-ease-standard), opacity var(--ca-duration-fast) var(--ca-ease-standard);
	}
	/* The ground of the picked name, under every name so it can pass the ones between. */
	.pick button[aria-pressed="true"]::before {
		content: "";
		position: absolute;
		z-index: -1;
		inset: 0;
		border-radius: inherit;
		background: var(--ca-text-primary);
		transform-origin: left;
		animation: pill-travel var(--ca-duration-base) var(--ca-ease-standard);
	}
	@keyframes pill-travel {
		from {
			transform: translate(var(--from-x, 0), var(--from-y, 0)) scaleX(var(--from-w, 1));
		}
	}
	/* What each one is, where five of them fit. */
	.pick small {
		display: none;
		font-size: var(--ca-font-size-body2);
		font-weight: var(--ca-font-weight-regular, 400);
	}
	@media (min-width: 1200px) {
		.pick small {
			display: inline;
		}
	}
	.pick i {
		inline-size: var(--ca-space-2);
		block-size: var(--ca-space-2);
		border-radius: var(--ca-radius-pill);
		background: var(--product);
	}
	.open {
		position: absolute;
		inset-block-end: var(--ca-space-5);
		inset-inline-start: var(--ca-space-5);
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-2);
		min-block-size: var(--ca-touch-target);
		padding-inline: var(--ca-space-5);
		border-radius: var(--ca-radius-pill);
		background: var(--ca-surface-floating, var(--ca-surface-overlay));
		box-shadow: var(--ca-shadow-md);
		color: var(--ca-text-primary);
		font-weight: var(--ca-font-weight-medium);
	}
	.open :global(svg) {
		inline-size: var(--ca-space-4);
		block-size: var(--ca-space-4);
	}
	@media (max-width: 599.98px) {
		/* Under the picture: on it, the button hid what the product shows. */
		.open {
			position: static;
			display: flex;
			justify-content: center;
			border-radius: 0;
			box-shadow: none;
		}
		/* Five names fit a phone without their colours, edge to edge. */
		.pick button {
			min-block-size: var(--ca-touch-target);
			padding-inline: var(--ca-space-2-5);
		}
		.pick i {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.world {
			transition: none;
		}
	}
</style>
