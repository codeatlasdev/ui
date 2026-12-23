<script lang="ts">
	import { PAGE_SHOT, pageShot } from "~/lib/page-shot";
	import { stageUrl } from "./stage-protocol";

	/** A full page drawn small: `/templates/app/dashboard/`. A picture only, so the link around it carries the name. */
	let { route }: { route: string } = $props();

	const SCHEMES = ["light", "dark"] as const;
	// The build takes the pictures (scripts/page-shots.ts). They were live pages in iframes: each one loaded and ran a
	// whole app to fill a thumbnail, and a phone ran out of memory (#2769). `astro dev` has no pictures and keeps those.
	const live = import.meta.env.DEV;
</script>

<div class="thumb" aria-hidden="true">
	{#each SCHEMES as scheme (scheme)}
		{#if live}
			<iframe class="thumb__page thumb__page--{scheme}" src={stageUrl(route, { scheme })} title="" loading="lazy" tabindex="-1" inert></iframe>
		{:else}
			<img class="thumb__shot thumb__shot--{scheme}" src={pageShot(route, scheme)} alt="" loading="lazy" decoding="async" width={PAGE_SHOT.width} height={PAGE_SHOT.height} />
		{/if}
	{/each}
</div>

<style>
	.thumb {
		container-type: size;
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: var(--ca-surface-sunken, var(--ca-surface-raised));
	}
	.thumb__shot {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: top left;
	}
	/* The one that is not shown is not downloaded: a lazy image or frame with no box never loads. */
	:global(:root.dark) .thumb__shot--light,
	:global(:root:not(.dark)) .thumb__shot--dark,
	:global(:root.dark) .thumb__page--light,
	:global(:root:not(.dark)) .thumb__page--dark {
		display: none;
	}
	.thumb__page {
		--thumb-page-width: 1280px;
		--thumb-page-height: 800px;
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
</style>
