<script lang="ts">
	// The headline says what this is. The row on the picture picks one of five products: its colour, its place, the running
	// app and its theme file follow.
	import { Button, CopyButton } from "@codeatlasdev/ui";
	import { untrack } from "svelte";
	import type { HomeProduct } from "~/data/home";
	import { AGENT_PROMPT } from "../../data/agent-prompt";
	import Behind from "./Behind.svelte";
	import Place from "./Place.svelte";
	import type { WorldId } from "./worlds";

	interface Props {
		products: HomeProduct[];
		/** The theme file of each product, highlighted at build time. */
		files: Record<string, string>;
		components: number;
	}
	let { products, files, components }: Props = $props();

	let id = $state<WorldId>(untrack(() => products[0].id));
	const product = $derived(products.find((p) => p.id === id) ?? products[0]);
</script>

<div class="home" style="--product:{product.color}">
	<section class="hero" aria-labelledby="page-title">
		<h1 id="page-title">
			<span>The Svelte&nbsp;5 UI library</span>
			<span>for <em>apps</em> people want to use.</span>
		</h1>
		<div class="hero__row">
			<p>Free components and whole screens for SvelteKit and Astro. One file sets the look, and one command finds what is broken on the page.</p>
			<div class="hero__act">
				<Button size="lg" href="/docs/getting-started/installation/">Get started</Button>
				<CopyButton size="lg" variant="ghost" value={AGENT_PROMPT} label="Copy AI setup prompt" toast="Prompt copied. Paste it into your coding agent." />
			</div>
		</div>
		<p class="hero__facts">{components} components · MIT</p>
		<Place {products} bind:id />
	</section>
	<Behind {product} file={files[product.id]} />
</div>

<style>
	.home {
		--home-h1: clamp(2.625rem, 6.3vw, 6.5rem);
		--home-leading: 1.06;
		--home-tracking: -0.045em;
		--home-word: color-mix(in oklab, var(--product) 88%, var(--ca-text-primary));
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-24);
	}
	:global(:root.dark) .home {
		--home-word: color-mix(in oklab, var(--product) 52%, var(--ca-text-primary));
	}
	h1 {
		margin: 0;
		font-size: var(--home-h1);
		line-height: var(--home-leading);
		letter-spacing: var(--home-tracking);
	}
	h1 em {
		color: var(--home-word);
		font-style: normal;
		transition: color var(--ca-duration-slow) var(--ca-ease-standard);
	}
	.hero__row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-5) var(--ca-space-10);
		margin-block: var(--ca-space-6) var(--ca-space-8);
	}
	.hero__row p {
		--home-lead: 58ch;
		max-inline-size: var(--home-lead);
		margin: 0;
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-lg);
	}
	.hero__act {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ca-space-2);
	}
	h1 > span {
		display: block;
	}
	.hero__facts {
		margin: calc(-1 * var(--ca-space-5)) 0 var(--ca-space-5);
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-body2);
	}
	@media (max-width: 599.98px) {
		.home {
			gap: var(--ca-space-16);
		}
		.hero__act {
			flex: 1 1 100%;
		}
		.hero__act > :global(:first-child) {
			flex: 1 0 auto;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		h1 em {
			transition: none;
		}
	}
</style>
