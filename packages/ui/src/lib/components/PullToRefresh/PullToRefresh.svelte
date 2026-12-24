<script lang="ts">
	import { ArrowDown } from "@lucide/svelte";
	import { onMount, type Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import { Spring } from "svelte/motion";
	import { scrollFocusable } from "../../actions/scroll-focusable.js";
	import { gestures } from "../../i18n/groups/gestures.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import { commits, trackDrag } from "../../primitives/gesture.js";
	import { pageScrollY } from "../../primitives/scroll-lock.js";
	import { reducedMotion } from "../../stores/reduced-motion.svelte.js";
	import { viewport } from "../../stores/viewport.svelte.js";
	import { announce } from "../../utils/announce.js";
	import Button from "../Button/Button.svelte";
	import Spinner from "../Spinner/Spinner.svelte";

	/**
	 * PullToRefresh: a scrolling list that refreshes when a finger pulls it down from the top.
	 *
	 * The component is the scroll container (give it a height or a flex slot). A touch or pen pull of
	 * `threshold` px (80) while the list is at the top, and no on-screen keyboard is open, calls `onrefresh`;
	 * a pull that stops short springs back. The indicator stays until the promise `onrefresh` returns settles.
	 * Every other pointer gets a Refresh button above the list; on a touch screen it is hidden until a keyboard
	 * or screen reader focuses it, so the gesture is never the only way.
	 *
	 * Usage:
	 *   <PullToRefresh onrefresh={() => reload()} class="inbox">…rows…</PullToRefresh>
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "class" | "onrefresh"> {
		/** Runs on a pull past `threshold`, and on the Refresh button. Return a promise to keep the indicator until it settles. */
		onrefresh: () => void | Promise<void>;
		/** Pull distance that refreshes, in px. Default 80. */
		threshold?: number;
		/** Turns the gesture and the button off. Default false. */
		disabled?: boolean;
		/** `auto` (default) draws the Refresh button except on touch; `focus`: keyboard and screen reader only. */
		button?: "auto" | "focus";
		/** Name of the Refresh button. Default from the active locale. */
		label?: string;
		class?: string;
		children: Snippet;
	}

	let {
		onrefresh,
		threshold = 80,
		disabled = false,
		label,
		button = "auto",
		class: className = "",
		children,
		...rest
	}: Props = $props();

	const t = useMessages(gestures);
	/** Height the indicator rests at while refreshing, and how far past the finger the pane lags (rubber band). */
	const HOLD = 48;
	const RESISTANCE = 0.5;

	const offset = new Spring(0, { stiffness: 0.25, damping: 0.8 });
	let root = $state<HTMLElement | null>(null);
	let refreshing = $state(false);
	let pulling = $state(false);
	let ready = $state(false);
	let coarse = $state(false);

	const shown = $derived(refreshing ? Math.max(offset.current, HOLD) : offset.current);

	function move(to: number) {
		offset.set(to, { instant: reducedMotion.value || pulling });
	}

	async function refresh() {
		refreshing = true;
		announce(t().gestures.refreshing);
		move(HOLD);
		try {
			await onrefresh();
		} finally {
			refreshing = false;
			move(0);
		}
	}

	/** At the top: neither the list nor any scrolled ancestor (or the page) has moved away from it. */
	function atTop(from: EventTarget | null): boolean {
		for (let el = from as Element | null; el; el = el.parentElement) if (el.scrollTop > 0) return false;
		return pageScrollY() <= 0;
	}

	onMount(() => {
		viewport.init();
		const mq = matchMedia("(pointer: coarse)");
		const sync = () => (coarse = mq.matches);
		sync();
		mq.addEventListener("change", sync);
		return () => mq.removeEventListener("change", sync);
	});

	$effect(() => {
		if (!root) return;
		return trackDrag(root, () => ({
			axis: "y",
			direction: 1,
			slop: 4,
			pointerTypes: ["touch", "pen"],
			accept: (e) => !disabled && !refreshing && !viewport.keyboardOpen && atTop(e.target),
			onStart() {
				pulling = true;
			},
			onMove(d) {
				ready = d.dy >= threshold;
				offset.set(Math.min(d.dy, threshold * 1.5) * RESISTANCE, { instant: true });
			},
			onEnd(d) {
				pulling = false;
				ready = false;
				if (commits(d.dy, threshold)) refresh();
				else move(0);
			},
			onCancel: () => ((pulling = false), (ready = false), move(0)),
		}));
	});
</script>

<div
	{...rest}
	bind:this={root}
	{@attach scrollFocusable()}
	class="ca-ptr {className}"
	data-state={refreshing ? "refreshing" : pulling ? (ready ? "ready" : "pulling") : "idle"}
	aria-busy={refreshing || undefined}
>
	<div class="ca-ptr__pane" data-pulled={shown > 0 ? '' : undefined} style="--_ptr-shown:{shown}px">
		<div class="ca-ptr__indicator" aria-hidden="true" data-ready={ready || undefined}>
			{#if refreshing}
				<Spinner size={20} label="" />
			{:else}
				<ArrowDown size={20} />
			{/if}
		</div>
		<!-- Not in `ca-ptr__action`'s own box: the sr-only utility must size the wrapper, so the layout lives one level down. -->
		<div class={coarse || button === "focus" ? "ca-sr-only ca-sr-only--focusable" : undefined}>
			<div class="ca-ptr__action">
				<Button variant="ghost" size="sm" loading={refreshing} {disabled} onclick={refresh}>
					{label ?? t().gestures.refresh}
				</Button>
			</div>
		</div>
		{@render children()}
	</div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-ptr {
		position: relative;
		overflow-y: auto;
		/* The browser's own pull-to-refresh and scroll chaining stay out of the way. */
		overscroll-behavior-y: contain;
	}
	.ca-ptr__action {
		display: flex;
		justify-content: center;
		padding: var(--ca-space-1);
	}
	.ca-ptr__pane {
		position: relative;
	}
	/* Only while pulled: a translate at rest would make the pane the box of its fixed descendants. */
	.ca-ptr__pane[data-pulled] {
		translate: 0 var(--_ptr-shown);
	}
	/* Above the pane: it comes into view as the pane is pulled down. */
	.ca-ptr__indicator {
		position: absolute;
		inset-inline: 0;
		bottom: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		height: var(--ca-space-12);
		color: var(--ca-text-secondary);
	}
	.ca-ptr__indicator :global(svg) {
		transition: rotate var(--ca-duration-fast) var(--ca-ease-standard);
	}
	.ca-ptr__indicator[data-ready] {
		color: var(--ca-brand-text);
	}
	.ca-ptr__indicator[data-ready] :global(svg) {
		rotate: 180deg;
	}
}
</style>
