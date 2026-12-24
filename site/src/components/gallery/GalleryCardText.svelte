<script lang="ts">
	import type { GalleryCard } from "~/lib/gallery-card";
	import { groupLabel } from "./labels";

	let { card }: { card: GalleryCard } = $props();
</script>

<div class="gx-card__meta">
	<span class="gx-card__num">{card.route ? "page" : `#${card.id}`}</span>
	<h2 class="gx-card__title">{card.title}</h2>
	{#if card.beta}<span class="gx-card__beta">beta</span>{/if}
	<a class="gx-card__group" href={card.docs}>{card.route ? card.page : groupLabel(card.group)}</a>
</div>
<p class="gx-card__summary">{card.summary}</p>

<style>
	.gx-card__meta {
		display: flex;
		align-items: baseline;
		gap: var(--ca-space-2);
		min-width: 0;
	}
	.gx-card__num {
		flex: none;
		font-family: var(--ca-font-mono);
		font-size: var(--ca-font-size-caption);
		font-variant-numeric: tabular-nums;
		color: var(--ca-text-hint);
	}
	.gx-card__title {
		flex: 0 1 auto;
		min-width: 0;
		margin: 0;
		overflow: hidden;
		font-size: var(--ca-font-size-body1);
		font-weight: var(--ca-font-weight-semibold);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.gx-card__beta {
		flex: none;
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-secondary);
	}
	.gx-card__group {
		/* Above the card's own link. */
		position: relative;
		flex: none;
		margin-inline-start: auto;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
		text-decoration: none;
	}
	.gx-card__group:hover {
		color: var(--ca-brand-text);
		text-decoration: underline;
	}
	.gx-card__summary {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		margin: 0;
		overflow: hidden;
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	:global(.gx[data-density="compact"]) .gx-card__summary {
		display: none;
	}
</style>
