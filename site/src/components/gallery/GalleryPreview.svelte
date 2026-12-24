<script lang="ts">
	import type { Component } from "svelte";
	import { onMount } from "svelte";
	import { loadDemo } from "./demo-loader";
	import DemoMount from "./DemoMount.svelte";
	import { fadeCuts } from "./preview-fade";
	import "./preview-screens.css";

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
		const pad = parseFloat(getComputedStyle(host).paddingBlockStart);
		const room = host.clientHeight - 2 * pad;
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
		// A pinned action bar that shows whole is the end of such a screen: it is not faded away.
		const bar = fit.querySelector(".ca-sticky-actions");
		const end = host.getBoundingClientRect().bottom;
		const at = bar?.getBoundingClientRect();
		const whole = !!at?.height && at.bottom <= end + 1 && at.bottom >= end - pad - 1;
		// Too tall, or a fixed-height screen whose parts spill past the picture.
		cut = !whole && (fit.scrollHeight * scale > room + 1 || host.scrollHeight > host.clientHeight + 1);
		fadeCuts(fit);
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
	.preview--cut {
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
	.preview__note {
		align-self: center;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
</style>
