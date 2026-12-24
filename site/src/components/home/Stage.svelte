<script lang="ts">
	// The product at a desktop and at a phone size, as the build photographed it (PageThumb). The link around opens it.
	import PageThumb from "~/components/gallery/PageThumb.svelte";

	let { route, enter }: { route: string; enter: boolean } = $props();
</script>

<div class="stage" data-enter={enter ? "" : undefined}>
	<div class="stage__desk"><PageThumb {route} /></div>
	<div class="stage__phone"><PageThumb {route} size="phone" /></div>
</div>

<style>
	.stage {
		/* What the headline and the row under it leave of the first screen, so the product is seen without scrolling. */
		--stage-head: 26rem;
		--stage-h: clamp(28rem, min(52vw, var(--ca-vh) - var(--stage-head)), 48rem);
		/* Room for the picker, and for the place to be seen. */
		--stage-sky: clamp(5.5rem, 8vw, 7rem);
		--stage-seen: calc(var(--stage-h) - var(--stage-sky));
		--stage-phone: clamp(10rem, var(--stage-seen) * 0.5, 18rem);
		--stage-gutter: clamp(var(--ca-space-5), 5vw, var(--ca-space-20));
		position: relative;
		display: flex;
		justify-content: center;
		gap: var(--ca-space-8);
		/* The picture is taller than the stage: it ends here, above the line that opens the product. */
		overflow: clip;
		block-size: var(--stage-h);
		padding: var(--stage-sky) var(--stage-gutter) 0;
	}
	.stage[data-enter] {
		animation: stage-in var(--ca-duration-slow) var(--ca-ease-decelerate);
	}
	.stage__desk,
	.stage__phone {
		overflow: clip;
		border-radius: var(--ca-radius-xl) var(--ca-radius-xl) 0 0;
		box-shadow: var(--ca-shadow-xl);
	}
	.stage__desk {
		flex: none;
		aspect-ratio: 8 / 5;
		/* Four fifths of the screen show: enough to read what the product does. */
		inline-size: min(76%, var(--stage-seen) * 2);
	}
	.stage__phone {
		flex: none;
		inline-size: var(--stage-phone);
		aspect-ratio: 390 / 760;
	}
	/* A phone shows the product on a phone. */
	@media (max-width: 599.98px) {
		.stage {
			--stage-head: 24rem;
			--stage-h: clamp(26rem, var(--ca-vh) - var(--stage-head), 36rem);
		}
		.stage__desk {
			display: none;
		}
		.stage__phone {
			inline-size: 100%;
		}
	}
	@keyframes stage-in {
		from {
			opacity: 0;
			translate: 0 var(--ca-space-4);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.stage[data-enter] {
			animation: none;
		}
	}
</style>
