<script lang="ts">
	import { Button } from "@codeatlasdev/ui";
	import { Check, Plus } from "@lucide/svelte";
	import { type GalleryCard, viewerHref } from "~/lib/gallery-card";
	import GalleryCardText from "./GalleryCardText.svelte";
	import GalleryPreview from "./GalleryPreview.svelte";
	import PageThumb from "./PageThumb.svelte";

	interface Props {
		card: GalleryCard;
		picked: boolean;
		onpick: (id: string, on: boolean) => void;
		/** The viewer is about to open from this card. */
		onopen: (card: HTMLElement) => void;
	}
	let { card, picked, onpick, onopen }: Props = $props();

	let article = $state<HTMLElement>();
</script>

<li class="gx-cell">
	<article class={['gx-card', { 'gx-card--picked': picked }]} id={card.id} bind:this={article}>
		<div class="gx-card__stage">
			{#if card.route}
				<PageThumb route={card.route} size="auto" />
			{:else if card.path}
				<GalleryPreview path={card.path} />
			{/if}
		</div>
		<!-- The stretched link: a tap anywhere on the card opens the viewer. -->
		<a class="gx-card__open" href={viewerHref(card.id)} aria-label={`Open ${card.title}`} onclick={() => article && onopen(article)}></a>
		<GalleryCardText {card} />
		<span class="gx-card__pick">
			<Button
				size="sm"
				variant={picked ? "outlined" : "ghost"}
				aria-pressed={picked}
				aria-label={`${picked ? "In AI list" : "Add to AI list"}: ${card.title}`}
				onclick={() => onpick(card.id, !picked)}
			>
				{#snippet leading()}
					{#if picked}<Check size={14} aria-hidden="true" />{:else}<Plus size={14} aria-hidden="true" />{/if}
				{/snippet}
				{picked ? "In AI list" : "Add to AI list"}
			</Button>
		</span>
	</article>
</li>

<style>
	.gx-cell {
		display: grid;
		min-width: 0;
	}
	.gx-card {
		display: grid;
		position: relative;
		grid-template-rows: auto auto 1fr auto;
		gap: var(--ca-space-2);
		min-width: 0;
		scroll-margin-block: calc(var(--ca-space-16) * 2);
	}
	/* The stage is the card: a sunken plate the demo sits on, framed by one hairline. */
	.gx-card__stage {
		position: relative;
		height: var(--gx-stage-h);
		contain: layout paint;
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-sunken, var(--ca-surface-raised));
		box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-subtle);
		overflow: hidden;
		transition:
			box-shadow var(--ca-paint-fast) var(--ca-ease-standard),
			translate var(--ca-duration-fast) var(--ca-ease-standard);
	}
	.gx-card:hover .gx-card__stage,
	.gx-card:focus-within .gx-card__stage {
		box-shadow:
			inset 0 0 0 var(--ca-border-width) var(--ca-outline-strong),
			var(--ca-shadow-md);
		translate: 0 calc(var(--ca-border-width) * -2);
	}
	.gx-card--picked .gx-card__stage {
		box-shadow:
			inset 0 0 0 var(--ca-border-width-strong) var(--ca-brand-main),
			var(--ca-shadow-sm);
	}
	.gx-card__open {
		position: absolute;
		inset: 0;
		border-radius: var(--ca-radius-lg);
	}
	/* Above the link: its own action, under the demo and never on it. */
	.gx-card__pick {
		position: relative;
		justify-self: start;
		margin-inline-start: calc(var(--ca-space-3) * -1);
	}
	/* A press answers at once. */
	.gx-card:has(.gx-card__open:active) .gx-card__stage {
		translate: 0;
		box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-strong);
	}
	@media (prefers-reduced-motion: reduce) {
		.gx-card__stage {
			transition: none;
			translate: none;
		}
		.gx-card:hover .gx-card__stage {
			translate: none;
		}
	}
	/* A phone lays out only the cards near the screen. Not where a pointer hovers: it would clip the raised shadow. */
	@media (hover: none) {
		.gx-cell {
			--gx-cell-h: 31rem;
			content-visibility: auto;
			contain-intrinsic-size: auto var(--gx-cell-h);
		}
	}
</style>
