<script lang="ts">
	import type { Component } from "svelte";
	import { onMount } from "svelte";
	import { loadDemo } from "./demo-loader";
	import DemoMount from "./DemoMount.svelte";
	import { trimCuts } from "./preview-cut";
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
	/** A tall demo is drawn smaller to show whole, down to this: under it the words stop being words. */
	const FLOOR = 0.6;
	/** One that does not fit even then, and a whole screen, which scrolls: smaller by this, so more of it shows. */
	const TALL = 0.75;
	/** Parts of an app: the card is their window. */
	const SCREEN = ".ca-shell, .demo-window, :has(> .ca-shell)";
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

	// Set on the element, not through state: the measures below must see it at once.
	function draw(scale: number) {
		fit!.style.zoom = String(scale);
		fit!.style.setProperty("--gx-zoom", String(scale));
	}
	/** How many times too big the demo is for its card at this scale, in height or in the width of what it scrolls. */
	function excess(scale: number, room: number) {
		draw(scale);
		let over = Math.max((fit!.scrollHeight * scale) / room, fit!.scrollWidth / fit!.clientWidth);
		for (const el of fit!.querySelectorAll<HTMLElement>("*")) {
			if (el.scrollWidth <= el.clientWidth + 2 || el.clientWidth < 40) continue;
			const style = getComputedStyle(el);
			if (style.overflowX === "visible" || style.textOverflow === "ellipsis") continue;
			over = Math.max(over, el.scrollWidth / el.clientWidth);
		}
		return over;
	}

	// The demo is laid out at the width of the card, as in an app. One that is too tall or too wide is drawn smaller
	// until it shows whole, a narrow one is centred, a lone control is drawn closer, and nothing is cut half way.
	function frame() {
		if (!host || !fit?.firstElementChild) return;
		draw(1);
		fit.classList.remove("preview__fit--narrow");
		const pad = parseFloat(getComputedStyle(host).paddingBlockStart);
		const room = host.clientHeight - 2 * pad;
		if (fit.firstElementChild.matches(SCREEN)) {
			draw(TALL);
			trimCuts(fit, host);
			return;
		}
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
		const over = excess(1, room);
		if (over <= 1.005) {
			if (share < LONE && fit.scrollHeight * CLOSER <= room) draw(CLOSER);
		} else {
			// Drawn smaller, it is laid out wider and gets shorter: look for the largest scale that fits.
			let low = Math.max(FLOOR, 1 / over);
			let high = 1;
			while (low > FLOOR && excess(low, room) > 1.005) {
				high = low;
				low = Math.max(FLOOR, low - 0.08);
			}
			if (excess(low, room) > 1.005) draw(TALL);
			else {
				for (let i = 0; i < 3; i++) {
					const mid = (low + high) / 2;
					if (excess(mid, room) > 1.005) high = mid;
					else low = mid;
				}
				draw(low);
			}
		}
		trimCuts(fit, host);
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
