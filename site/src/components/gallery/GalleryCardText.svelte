<script lang="ts">
	import type { GalleryCard } from "~/lib/gallery-card";
	import { groupLabel } from "./labels";

	let { card }: { card: GalleryCard } = $props();
</script>

<div class="gx-card__meta">
	<span class="gx-card__num">{card.route ? "page" : `#${card.id}`}</span>
	<h2 class="gx-card__title">{card.title}</h2>
	{#if card.beta}<span class="gx-card__beta">beta</span>{/if}
	<span class="gx-card__group">{card.route ? card.page : groupLabel(card.group)}</span>
</div>
<p class="gx-card__summary">{card.summary}</p>

<style>
	.gx-card__meta {
		display: flex;
		flex-wrap: wrap;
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
		/* A long title wraps beside the number: a cut one has no way to be read. */
		flex: 1 1 0;
		min-width: calc(var(--ca-space-unit) * 30);
		margin: 0;
		overflow-wrap: anywhere;
		font-size: var(--ca-font-size-body1);
		font-weight: var(--ca-font-weight-semibold);
	}
	.gx-card__beta {
		flex: none;
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-secondary);
	}
	.gx-card__group {
		flex: none;
		margin-inline-start: auto;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.gx-card__summary {
		margin: 0;
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	:global(.gx[data-density="compact"]) .gx-card__summary {
		display: none;
	}
</style>
