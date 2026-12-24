<script lang="ts">
	import { Chip, IconButton } from "@codeatlasdev/ui";
	import { ArrowLeft, ChevronLeft, ChevronRight } from "@lucide/svelte";
	import type { Snippet } from "svelte";
	import type { GalleryItem } from "~/lib/gallery-items";
	import type { Trail } from "./item-trail.svelte";

	let { item, trail, actions }: { item: GalleryItem; trail: Trail; actions: Snippet } = $props();
</script>

<header class="iv-head">
	<div class="iv-head__nav">
		<a class="iv-head__back" href={trail.list} onclick={trail.back}>
			<ArrowLeft size={16} aria-hidden="true" /> All demos
		</a>
		<span class="iv-head__pos">{trail.at + 1} of {trail.ids.length}</span>
		<nav class="iv-head__steps" aria-label="Previous and next demo">
			{#each [["Previous demo", trail.prev, ChevronLeft], ["Next demo", trail.next, ChevronRight]] as const as [label, id, Icon] (label)}
				<IconButton
					variant="ghost"
					href={id ? `/gallery/${id}/` : undefined}
					disabled={!id}
					aria-label={label}
					onclick={(e: MouseEvent) => id && trail.step(e, id)}
				>
					<Icon size={20} />
				</IconButton>
			{/each}
		</nav>
	</div>
	<div class="iv-head__row">
		<div class="iv-head__title">
			<h1 id="page-title">{item.title}</h1>
			<span class="iv-head__num">#{item.id}</span>
			{#if item.beta}<Chip size="sm" variant="warning" label="Beta" />{/if}
		</div>
		<div class="iv-head__actions">{@render actions()}</div>
	</div>
</header>

<style>
	.iv-head {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-1);
	}
	.iv-head__nav {
		display: flex;
		align-items: center;
		gap: var(--ca-space-2);
	}
	.iv-head__back {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-1);
		min-height: var(--ca-touch-target);
		margin-inline-end: auto;
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-body2);
		text-decoration: none;
	}
	.iv-head__pos {
		font-size: var(--ca-font-size-caption);
		font-variant-numeric: tabular-nums;
		color: var(--ca-text-secondary);
	}
	.iv-head__steps {
		display: flex;
		gap: var(--ca-space-1);
	}
	.iv-head__row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-3) var(--ca-space-6);
	}
	.iv-head__title {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--ca-space-2);
		min-width: 0;
	}
	.iv-head__title h1 {
		margin: 0;
		font-size: var(--ca-font-size-h4);
		line-height: var(--ca-line-height-tight);
		text-wrap: balance;
	}
	.iv-head__num {
		font-family: var(--ca-font-mono);
		font-size: var(--ca-font-size-caption);
		font-variant-numeric: tabular-nums;
		color: var(--ca-text-secondary);
	}
	/* A phone has these under the thumb, in the bar at the bottom. */
	.iv-head__actions {
		display: none;
	}
	@media (min-width: 900px) {
		.iv-head__title h1 {
			font-size: var(--ca-font-size-h2);
		}
		.iv-head__actions {
			display: flex;
			gap: var(--ca-space-2);
		}
	}
</style>
