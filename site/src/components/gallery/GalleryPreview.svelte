<script lang="ts">
	import type { Component } from "svelte";
	import { onMount } from "svelte";
	import { loadDemo } from "./demo-loader";
	import DemoMount from "./DemoMount.svelte";
	import { fitPreview } from "./preview-fit";
	import "./preview-screens.css";

	interface Props {
		/** `<group>/<page>/<Variant>`, relative to `src/demos`. */
		path: string;
	}
	let { path }: Props = $props();

	let host = $state<HTMLElement>();
	let fit = $state<HTMLElement>();
	let Demo = $state<Component | null>(null);
	let failed = $state(false);

	// Mounted only while the card is near the viewport, and unmounted again far away: 370+ live
	// demos never exist at once (a long grid stays light), and the fixed box keeps layout still.
	onMount(() => {
		if (!host) return;
		const io = new IntersectionObserver(
			(entries) => {
				const near = entries.some((e) => e.isIntersecting);
				if (!near) {
					Demo = null;
					return;
				}
				if (Demo) return;
				loadDemo(path).then(
					(demo) => (Demo = demo),
					() => (failed = true)
				);
			},
			{ rootMargin: "300px" }
		);
		io.observe(host);
		return () => io.disconnect();
	});

	function frame() {
		if (host && fit) fitPreview(fit, host);
	}
	// A demo settles after it mounts: fonts, pictures and charts that measure their box arrive later.
	$effect(() => {
		if (!Demo || !host) return;
		const timers = [50, 400, 1500].map((ms) => setTimeout(frame, ms));
		const ro = new ResizeObserver(frame);
		ro.observe(host);
		// A picture that loads late, or rows that arrive, make the demo taller after the last timer.
		if (fit) ro.observe(fit);
		return () => {
			timers.forEach(clearTimeout);
			ro.disconnect();
		};
	});
</script>

<!-- A picture of the demo: the card's link lies over it, so nothing in it takes focus. -->
<div class="preview" bind:this={host} inert>
	{#if Demo}
		<div class="preview__fit" bind:this={fit}>
			<DemoMount demo={Demo} {path} />
		</div>
	{:else if failed}
		<span class="preview__note">Preview unavailable. Open it to see the demo.</span>
	{/if}
</div>

<style>
	.preview {
		container-type: inline-size;
		--ca-vh: var(--gx-stage-h);
		--ca-vh-min: var(--gx-stage-h);
		/* The bars of one picture are measured against the window and published on the page: no picture reads them,
		   so a shell pads by the height of its own bar. */
		--ca-inset-top: initial;
		--ca-inset-bottom: initial;
		display: flex;
		flex-direction: column;
		justify-content: safe center;
		width: 100%;
		height: 100%;
		min-width: 0;
		padding: var(--ca-space-4);
		overflow: hidden;
	}
	/* Still loading: a quiet shape, not a blank plate. */
	.preview:empty::before {
		content: "";
		align-self: center;
		inline-size: 50%;
		block-size: var(--ca-space-10);
		border-radius: var(--ca-radius-md);
		background: var(--ca-outline-subtle);
	}
	.preview__fit {
		display: flex;
		flex: none;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--ca-space-3);
		min-width: 0;
	}
	/* What fills a line in an app fills it here; buttons, chips and other inline parts keep their own width. */
	.preview__fit > :global(:is(div:not(.ca-seg, .ca-btn-group), section, article, header, footer, nav, aside, form, fieldset, figure, ul, ol, table, blockquote, p, h1, h2, h3, h4)) {
		flex: 1 1 100%;
		min-inline-size: 0;
	}
	.preview__fit:global(.preview__fit--narrow) > :global(div:not(.ca-seg, .ca-btn-group)) {
		flex: 0 1 auto;
	}
	.preview__note {
		align-self: center;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
</style>
