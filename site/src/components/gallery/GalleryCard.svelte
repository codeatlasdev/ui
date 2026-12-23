<script lang="ts">
	import { Checkbox } from "@codeatlasdev/ui";
	import { ArrowUpRight } from "@lucide/svelte";
	import { type GalleryCard, viewerHref } from "~/lib/gallery-card";
	import GalleryCardText from "./GalleryCardText.svelte";
	import GalleryPreview from "./GalleryPreview.svelte";
	import PageThumb from "./PageThumb.svelte";

	interface Props {
		card: GalleryCard;
		picked: boolean;
		onpick: (id: string, on: boolean) => void;
	}
	let { card, picked, onpick }: Props = $props();

	/** Leaves the address of this card behind, so Back returns to it even where the browser kept no copy of the page. */
	const mark = () => history.replaceState(history.state, "", `#${card.id}`);
</script>

<li class="gx-cell">
	<article class={['gx-card', { 'gx-card--picked': picked }]} id={card.id}>
		<div class="gx-card__stage">
			{#if card.route}
				<PageThumb route={card.route} />
			{:else if card.path}
				<div class="gx-card__live"><GalleryPreview path={card.path} title={card.title} /></div>
			{/if}
			<!-- The stretched link: the whole stage opens the viewer; one real link per card for the keyboard. -->
			<a class="gx-card__open" href={viewerHref(card.id)} aria-label={`Open ${card.title}`} onclick={mark}>
				<span class="gx-card__open-label" aria-hidden="true">Open <ArrowUpRight size={14} /></span>
			</a>
			<span class="gx-card__pick">
				<Checkbox
					hideLabel
					label={`Pick ${card.route ? card.title : `#${card.id}`}`}
					checked={picked}
					onchange={(on) => onpick(card.id, on)}
				/>
			</span>
		</div>
		<GalleryCardText {card} />
	</article>
</li>

<style>
	.gx-cell {
		display: grid;
		min-width: 0;
	}
	.gx-card {
		display: grid;
		grid-template-rows: auto auto 1fr;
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
	.gx-card__live {
		display: grid;
		place-items: center;
		height: 100%;
		padding: var(--ca-space-5);
		box-sizing: border-box;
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
		display: flex;
		align-items: flex-end;
		justify-content: flex-end;
		padding: var(--ca-space-3);
		color: var(--ca-text-primary);
		text-decoration: none;
		border-radius: inherit;
		--ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
	}
	.gx-card__open-label {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-1);
		min-height: var(--ca-space-8);
		padding-inline: var(--ca-space-3);
		border-radius: var(--ca-radius-pill);
		background: var(--ca-surface-raised);
		box-shadow:
			inset 0 0 0 var(--ca-border-width) var(--ca-outline-default),
			var(--ca-shadow-sm);
		font-size: var(--ca-font-size-body2);
		font-weight: var(--ca-font-weight-medium);
		opacity: 0;
		translate: 0 var(--ca-space-1);
		transition:
			opacity var(--ca-duration-fast) var(--ca-ease-standard),
			translate var(--ca-duration-fast) var(--ca-ease-standard);
	}
	.gx-card__pick {
		position: absolute;
		inset-block-start: var(--ca-space-2);
		inset-inline-start: var(--ca-space-2);
		display: grid;
		place-items: center;
		padding: var(--ca-space-1);
		border-radius: var(--ca-radius-md);
		background: var(--ca-surface-raised);
		box-shadow: var(--ca-shadow-sm);
		opacity: 0;
		transition: opacity var(--ca-duration-fast) var(--ca-ease-standard);
	}
	.gx-card:hover .gx-card__open-label,
	.gx-card__open:focus-visible .gx-card__open-label {
		opacity: 1;
		translate: 0;
	}
	.gx-card:hover .gx-card__pick,
	.gx-card__pick:focus-within,
	.gx-card--picked .gx-card__pick {
		opacity: 1;
	}
	/* Touch has no hover: both controls are always there. */
	@media (hover: none) {
		.gx-card__open-label,
		.gx-card__pick {
			opacity: 1;
			translate: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gx-card__stage,
		.gx-card__open-label {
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
			--gx-cell-h: 24rem;
			content-visibility: auto;
			contain-intrinsic-size: auto var(--gx-cell-h);
		}
	}
</style>
