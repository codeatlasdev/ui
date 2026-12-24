<script lang="ts">
	import type { Component } from "svelte";
	import { onMount } from "svelte";
	import { loadDemo } from "./demo-loader";
	import DemoMount from "./DemoMount.svelte";

	interface Props {
		/** `<group>/<page>/<Variant>`, relative to `src/demos`. */
		path: string;
	}
	let { path }: Props = $props();

	/** A lone control is drawn closer, so the card does not read as empty. */
	const CLOSER = 1.3;
	/** Under these shares of the width a demo is centred, and counts as a lone control. */
	const NARROW = 0.7;
	const LONE = 0.45;
	let host = $state<HTMLElement>();
	let fit = $state<HTMLElement>();
	let cut = $state(false);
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

	// The demo is laid out at the width of the card, as in an app, so its text keeps its size. What is wider than the
	// card is drawn smaller, what is taller is cut and faded, a narrow one is centred, and a lone control is drawn closer.
	function frame() {
		if (!host || !fit?.firstElementChild) return;
		// Set on the element, not through state: the measures below must see it at once.
		fit.style.zoom = "1";
		fit.classList.remove("preview__fit--narrow");
		const room = host.clientHeight - 2 * parseFloat(getComputedStyle(host).paddingBlockStart);
		let left = Infinity;
		let right = -Infinity;
		for (const el of fit.querySelectorAll("*")) {
			if (el.firstElementChild && !el.matches("button, input, textarea, svg")) continue;
			const box = el.getBoundingClientRect();
			if (!box.width) continue;
			left = Math.min(left, box.left);
			right = Math.max(right, box.right);
		}
		const share = (right - left) / fit.clientWidth;
		if (share < NARROW) {
			// Shrunk to its content, a box with no width of its own (container queries) wraps or collapses: then it stays wide.
			const tall = fit.scrollHeight;
			fit.classList.add("preview__fit--narrow");
			if (fit.scrollHeight > tall) fit.classList.remove("preview__fit--narrow");
		}
		const closer = share < LONE && fit.scrollHeight * CLOSER <= room;
		const scale = closer ? CLOSER : Math.min(1, fit.clientWidth / fit.scrollWidth);
		fit.style.zoom = String(scale);
		cut = fit.scrollHeight * scale > room + 1;
	}
	// A demo settles after it mounts: fonts, pictures and charts that measure their box arrive later.
	$effect(() => {
		if (!Demo || !host) return;
		const timers = [50, 400, 1500].map((ms) => setTimeout(frame, ms));
		const ro = new ResizeObserver(frame);
		ro.observe(host);
		return () => {
			timers.forEach(clearTimeout);
			ro.disconnect();
		};
	});
</script>

<!-- A picture of the demo: the card's link lies over it, so nothing in it takes focus. -->
<div class={["preview", { "preview--cut": cut }]} bind:this={host} inert>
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
		--ca-vh: var(--gx-stage-h);
		--ca-vh-min: var(--gx-stage-h);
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
	/* A pinned action bar is the end of such a screen: it is not faded away. */
	.preview--cut:not(:has(:global(.ca-sticky-actions))) {
		mask-image: linear-gradient(to bottom, currentColor calc(100% - var(--ca-space-12)), transparent);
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
	/* An app's shell or a whole screen gets the card as its window, so its bars stay in sight. */
	.preview__fit > :global(:is(.ca-shell, .demo-window, div:has(> .ca-shell))) {
		block-size: calc(var(--gx-stage-h) - var(--ca-space-8));
	}
	@media (min-width: 900px) {
		/* A page header stacks by the window's width, and a card is a narrow box in a wide window: its actions take the
		   next line, not zero width. */
		.preview__fit :global(.ca-page-shell__header) {
			flex-wrap: wrap;
		}
		.preview__fit :global(.ca-page-shell__actions) {
			min-width: min-content;
			margin-inline-start: auto;
		}
		/* Actions that fold into More measure the room they have, so theirs is a whole line. */
		.preview__fit :global(.ca-page-shell__actions:is([data-collapse], :has(> .ca-screen__actions))) {
			flex-basis: 100%;
			min-width: 0;
		}
	}
	/* A list's search and a settings page's sections also follow the window: here they take their narrow form. */
	.preview__fit :global(.ca-app-list__toolbar > .ca-search-field) {
		flex: 1 1 100%;
		max-width: none;
	}
	.preview__fit :global(.ca-app-settings__body) {
		flex-direction: column;
	}
	.preview__fit :global(.ca-app-settings__nav) {
		flex-direction: row;
		width: 100%;
		border-inline-end: none;
	}
	.preview__fit :global(.ca-app-settings__nav-item) {
		width: auto;
	}
	/* A chart is drawn short enough to show whole, axis and legend with it. */
	.preview__fit :global(.ca-chart-wrap) {
		min-height: 0;
		max-height: var(--gx-chart-h);
	}
	/* The picture is not tapped: days drop the touch size, so a month shows all seven. */
	.preview__fit :global(:is(.ca-cal__day, .ca-cal__head-cell)) {
		width: var(--ca-space-10);
		height: var(--ca-space-10);
	}
	.preview__note {
		align-self: center;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
</style>
