<script lang="ts">
	import { ArrowUpRight } from "@lucide/svelte";
	import type { AnatomyPart } from "~/lib/item-tabs";
	import GalleryPreview from "./GalleryPreview.svelte";
	import { subordinate } from "./subordinate";

	interface Props {
		parts: AnatomyPart[];
		/** How the demo behaves and is built, one line each. */
		spec: string[];
		docs: string;
		related: { id: string; title: string; path: string }[];
	}
	let { parts, spec, docs, related }: Props = $props();
</script>

<section class="iv-about" id="built-with" aria-labelledby="built-title">
	<h2 id="built-title">Made with</h2>
	<ul class="iv-about__parts">
		{#each parts as p (p.name)}
			<li>
				{#if p.href}
					<a href={p.href}>{p.name}<ArrowUpRight size={14} aria-hidden="true" /></a>
				{:else}
					<span>{p.name}</span>
				{/if}
				<code>{p.from}</code>
			</li>
		{/each}
	</ul>
	<a class="iv-about__docs" href={docs}>Read this demo in the docs</a>
	{#if spec.length}
		<details class="iv-about__spec">
			<summary>How it is built</summary>
			<ul>
				{#each spec as line (line)}<li>{line}</li>{/each}
			</ul>
		</details>
	{/if}
</section>

{#if related.length}
	<section class="iv-about" aria-labelledby="related-title">
		<h2 id="related-title">Related demos</h2>
		<ul class="iv-about__related" {@attach subordinate}>
			{#each related as r (r.id)}
				<li>
					<!-- Spread: the preview takes what it needs of the entry. -->
					<div class="iv-about__shot" inert><GalleryPreview {...r} /></div>
					<a href={`/gallery/${r.id}/`}>{r.title}</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.iv-about {
		--iv-about-shot-h: 11rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-3);
		min-width: 0;
		scroll-margin-top: var(--ca-space-16);
	}
	.iv-about h2 {
		margin: 0;
		font-size: var(--ca-font-size-h5);
	}
	.iv-about ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.iv-about__parts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
		gap: var(--ca-space-2);
	}
	.iv-about__parts li {
		display: grid;
		padding: var(--ca-space-1) var(--ca-space-4) var(--ca-space-3);
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-raised);
	}
	.iv-about__parts li > a,
	.iv-about__parts li > span,
	.iv-about__docs,
	.iv-about summary {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-1);
		min-height: var(--ca-touch-target);
		font-weight: var(--ca-font-weight-medium);
	}
	.iv-about__parts code {
		font-family: var(--ca-font-mono);
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
		overflow-wrap: anywhere;
	}
	.iv-about__docs {
		justify-self: start;
	}
	.iv-about__spec ul {
		display: grid;
		gap: var(--ca-space-2);
		color: var(--ca-text-secondary);
		overflow-wrap: anywhere;
	}
	/* A phone swipes through them: six stacked previews would be three screens of scrolling. */
	.iv-about__related {
		--iv-about-card-w: 80%;
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: var(--iv-about-card-w);
		gap: var(--ca-space-3);
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		overscroll-behavior-x: contain;
	}
	@media (min-width: 600px) {
		.iv-about__related {
			grid-auto-flow: row;
			grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
			overflow: visible;
		}
	}
	.iv-about__related li {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-2);
		min-width: 0;
		scroll-snap-align: start;
	}
	.iv-about__shot {
		--ca-inset-bottom: initial;
		--ca-float-bottom: initial;
		/* The preview draws a demo for a card of this height. */
		--gx-stage-h: var(--iv-about-shot-h);
		--gx-chart-h: calc(var(--iv-about-shot-h) - var(--ca-space-8));
		height: var(--iv-about-shot-h);
		contain: layout paint;
		overflow: hidden;
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-sunken);
	}
	.iv-about__related a {
		display: flex;
		align-items: center;
		min-height: var(--ca-touch-target);
		font-weight: var(--ca-font-weight-medium);
	}
	/* The whole card opens it. */
	.iv-about__related a::after {
		content: "";
		position: absolute;
		inset: 0;
	}
</style>
