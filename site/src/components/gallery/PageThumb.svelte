<script lang="ts">
	import { pageShot, SHOTS, type ShotSize } from "~/lib/page-shot";
	import { stageUrl } from "./stage-protocol";

	/** A full page drawn small: `/templates/app/dashboard/`. Without `alt`, a picture only: the link around it names it. */
	/** `auto` is the phone's picture under 600px and the desktop one from there. */
	let { route, size = "desk", alt = "" }: { route: string; size?: ShotSize | "auto"; alt?: string } = $props();
	const box = $derived(SHOTS[size === "auto" ? "desk" : size]);
	const phone = $derived(size === "auto" ? SHOTS.phone : null);

	const SCHEMES = ["light", "dark"] as const;
	// The build takes the pictures (scripts/page-shots.ts). They were live pages in iframes: each one loaded and ran a
	// whole app to fill a thumbnail, and a phone ran out of memory (#2769). `astro dev` has no pictures and keeps those.
	const live = import.meta.env.DEV;
	// Their words stand in the middle of the screen: a card that keeps only the top of the picture showed none.
	const CENTRED = /\/error\/(404|500)\//;
</script>

<div class="thumb" aria-hidden={alt ? undefined : "true"} style="--thumb-desk-width:{box.width}px;--thumb-desk-height:{box.height}px{phone ? `;--thumb-phone-width:${phone.width}px;--thumb-phone-height:${phone.height}px` : ''}" data-auto={phone ? "" : undefined} data-centred={CENTRED.test(route) ? "" : undefined}>
	{#each SCHEMES as scheme (scheme)}
		{#if live}
			<iframe class="thumb__page thumb__page--{scheme}" src={stageUrl(route, { scheme })} title={alt} loading="lazy" tabindex="-1" inert></iframe>
		{:else}
			<picture>
				{#if phone}<source media="(max-width: 599.98px)" srcset={pageShot(route, scheme, "phone")} />{/if}
				<img class="thumb__shot thumb__shot--{scheme}" src={pageShot(route, scheme, size === "auto" ? "desk" : size)} {alt} loading="lazy" decoding="async" width={box.width} height={box.height} />
			</picture>
		{/if}
	{/each}
</div>

<style>
	.thumb {
		--thumb-page-width: var(--thumb-desk-width);
		--thumb-page-height: var(--thumb-desk-height);
		container-type: size;
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: var(--ca-surface-sunken, var(--ca-surface-raised));
	}
	.thumb picture {
		display: contents;
	}
	.thumb__shot {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: top left;
	}
	/* A card is squarer than a desktop screen: filling it sliced a form or a panel at the side. The whole page shows. */
	@media (min-width: 600px) {
		.thumb[data-auto] .thumb__shot {
			object-fit: contain;
			object-position: center;
		}
	}
	.thumb[data-centred] .thumb__shot {
		object-position: center;
	}
	/* The one that is not shown is not downloaded: a lazy image or frame with no box never loads. */
	:global(:root.dark) .thumb__shot--light,
	:global(:root:not(.dark)) .thumb__shot--dark,
	:global(:root.dark) .thumb__page--light,
	:global(:root:not(.dark)) .thumb__page--dark {
		display: none;
	}
	.thumb__page {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		width: var(--thumb-page-width);
		height: var(--thumb-page-height);
		border: 0;
		/* The width of the box over the width of the page, as a number. */
		transform: scale(max(tan(atan2(100cqw, var(--thumb-page-width))), tan(atan2(100cqh, var(--thumb-page-height)))));
		transform-origin: top left;
		pointer-events: none;
	}
	@media (max-width: 599.98px) {
		.thumb[data-auto] {
			--thumb-page-width: var(--thumb-phone-width);
			--thumb-page-height: var(--thumb-phone-height);
		}
	}
</style>
