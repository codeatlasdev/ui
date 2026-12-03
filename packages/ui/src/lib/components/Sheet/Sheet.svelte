<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { sheet } from '../../i18n/groups/sheet.js';
	import { X } from "@lucide/svelte";
	import { createIds, createPresence } from "../../primitives/index.js";
	import { commits, createVelocity } from "../../primitives/gesture.js";
	import { modalLayer } from "../Dialog/modal-layer.svelte.js";
	import type { Snippet } from "svelte";
	import type { HTMLDialogAttributes } from "svelte/elements";
	import { Spring } from "svelte/motion";
	import { scrollFocusable } from "../../actions/scroll-focusable.js";
	import { reducedMotion } from "../../stores/reduced-motion.svelte";
	import "../Dialog/dialog.css";
  const t = useMessages(sheet);

	/**
	 * Sheet: mobile-first bottom sheet.
	 *
	 * Below 900px it slides up from the bottom edge (drag handle, safe-area padding, rounded top);
	 * from 900px up it renders as a centered dialog. A native modal <dialog> supplies the top layer, inert
	 * page, focus restore, Escape, backdrop dismissal and scroll lock. Motion is off under reduced-motion.
	 *
	 * Swipe to dismiss: drag the handle or header down on the bottom sheet. Past 30% of the panel
	 * height, or a release faster than 0.5 px/ms, closes it; otherwise it springs back.
	 * Disabled under reduced-motion and in the centered desktop layout (tap/close button still work).
 * The scrim fades with the panel as it is dragged down.
 *
 * Snap points: `snapPoints={[0.5, 1]}` rests the bottom sheet at half and at full of its max height. It opens at
 * `snap` (bindable, default 0, an index into the points); a drag settles on the nearest point, a flick moves one
 * point in its direction, and a drag down from the lowest one dismisses. The footer stays on screen at every point.
	 *
	 * Usage:
	 *   <Sheet bind:open title="Switch session" description="Choose the active account">
	 *     …list…
	 *     {#snippet footer()}<Button fullWidth>New session</Button>{/snippet}
	 *   </Sheet>
	 */
	/**
	 * Other attributes (`data-testid`, `id`, `aria-*`) go to the `<dialog>`, like `Drawer`. An `aria-labelledby`
	 * or `aria-label` replaces the title reference; `aria-describedby` is added to the description's.
	 */
	interface Props
		extends Omit<HTMLDialogAttributes, "children" | "open" | "title" | "class" | "role" | "onclose" | "oncancel"> {
		open?: boolean;
		title?: string;
		description?: string;
		class?: string;
		onclose?: () => void;
		children: Snippet;
		footer?: Snippet;
		/** Drag the handle/header down to dismiss (bottom-sheet layout only). Default: true. */
		swipeToDismiss?: boolean;
		/** Render inside its container (absolute, no top layer, scroll lock or focus trap) so it follows a `data-preset` island. Default false. */
		inline?: boolean;
		/** Give the layer a browser-history entry under the overlay-history bridge, so Back closes it. Default true. */
		history?: boolean;
		/**
		 * Resting heights of the bottom sheet, as fractions of its max height (e.g. `[0.5, 1]`). A drag settles on the
		 * nearest one. Unset, the sheet is as tall as its content. The centered desktop dialog ignores them.
		 */
		snapPoints?: number[];
		/** Index in `snapPoints` the sheet rests at. Bindable: a drag writes it. Default 0. */
		snap?: number;
	}

	let {
		open = $bindable(false),
		title,
		description,
		onclose,
		children,
		footer,
		swipeToDismiss = true,
		inline = false,
		history = true,
		snapPoints,
		snap = $bindable(0),
		class: className = "",
		style,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
		"aria-describedby": ariaDescribedby,
		...rest
	}: Props = $props();

	const DISMISS_RATIO = 0.3;
	const DISMISS_VELOCITY = 0.5; // px/ms

	/** How far, in ms, a release keeps moving at its speed when it picks a snap point. */
	const PROJECT_MS = 200;

	const offset = new Spring(0, { stiffness: 0.25, damping: 0.8 });
	/** Height of a snapping sheet (px); with no snap points the content sizes it. */
	const height = new Spring(0, { stiffness: 0.25, damping: 0.8 });
	let dragging = $state(false);
	let panel = $state<HTMLElement | null>(null);
	let startY = 0;
	let lastY = 0;
	let startH = 0;
	/** Panel height at the start of a drag: the dismiss distance the scrim fades over. */
	let dragH = $state(1);
	const velocity = createVelocity();

	const points = $derived(snapPoints?.length ? [...snapPoints].sort((a, b) => a - b) : null);
	let maxH = $state(0);
	const snapAt = (i: number) => (points ? points[Math.min(Math.max(i, 0), points.length - 1)] * maxH : 0);
	// Place the sheet on its point when it opens or `snap` changes from outside; a drag places it itself.
	let placed = false;
	$effect(() => {
		if (!open) return void (placed = false);
		if (!points || !panel || dragging) return;
		maxH = Number.parseFloat(getComputedStyle(panel).maxHeight) || panel.getBoundingClientRect().height;
		height.set(snapAt(snap), { instant: !placed || reducedMotion.value });
		placed = true;
	});

	const canSwipe = $derived(swipeToDismiss && !reducedMotion.value);

	/** Single close path (Escape, scrim, close button, swipe): flips `open` and fires `onclose`. */
	function dismiss() {
		if (!open) return;
		open = false;
		onclose?.();
	}

	function onDragStart(e: PointerEvent) {
		// Swipe only applies to the bottom-sheet layout (handle is display:none on desktop).
		if (!canSwipe || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
		const target = e.target as HTMLElement;
		if (target.closest("button, a, input, textarea, select")) return;
		if (!(e.currentTarget as HTMLElement).offsetParent) return;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		dragging = true;
		startY = lastY = e.clientY;
		startH = height.current;
		dragH = panel?.getBoundingClientRect().height || 1;
		velocity.reset(e.clientX, e.clientY, e.timeStamp);
		offset.set(0, { instant: true });
	}

	function onDragMove(e: PointerEvent) {
		if (!dragging) return;
		velocity.push(e.clientX, e.clientY, e.timeStamp);
		lastY = e.clientY;
		const dy = e.clientY - startY;
		if (!points) return offset.set(Math.max(0, dy), { instant: true });
		// Above the lowest point the sheet grows and shrinks; below it the lowest sheet slides away.
		const want = startH - dy;
		const low = snapAt(0);
		height.set(Math.min(maxH, Math.max(low, want)), { instant: true });
		offset.set(Math.max(0, low - want), { instant: true });
	}

	function onDragEnd(e: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		(e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
		// Distance comes from the pointer, not `offset.current`: the Spring only advances on the next frame.
		if (!points) {
			const h = panel?.getBoundingClientRect().height ?? 0;
			if (commits(lastY - startY, h * DISMISS_RATIO, velocity.y, DISMISS_VELOCITY)) dismiss();
			offset.target = 0;
			return;
		}
		const want = startH - (lastY - startY);
		const low = snapAt(0);
		if (want < low && commits(low - want, low * DISMISS_RATIO, velocity.y, DISMISS_VELOCITY)) {
			dismiss();
			offset.target = 0;
			return;
		}
		// Where the release would carry the sheet, then the nearest point to that.
		const projected = want - velocity.y * PROJECT_MS;
		let best = 0;
		for (let i = 1; i < points.length; i++)
			if (Math.abs(snapAt(i) - projected) < Math.abs(snapAt(best) - projected)) best = i;
		snap = best;
		height.target = snapAt(best);
		offset.target = 0;
	}

	/** The scrim follows the dismiss drag: 1 at rest, 0 once the panel has left. */
	const scrim = $derived(Math.max(0, 1 - offset.current / dragH));
	const moving = $derived(dragging || offset.current > 0);
	const panelStyle = $derived(
		[
			offset.current > 0 ? `translate: 0 ${offset.current}px` : "",
			moving ? `--ca-sheet-scrim: ${scrim}` : "",
			points ? `--ca-sheet-h: ${height.current}px` : "",
			style ?? "",
		]
			.filter(Boolean)
			.join(";") || undefined
	);

	const uid = $props.id();
	const ids = createIds(uid);
	const presence = createPresence(() => open);
</script>

{#if presence.present}
	<!-- An explicit role keeps `[role="dialog"]` selectors (and every engine) seeing the dialog. -->
	<!-- svelte-ignore a11y_no_redundant_roles -->
	<dialog
		{...rest}
		bind:this={panel}
		class="ca-overlay ca-sheet__overlay ca-sheet {inline ? 'ca-overlay--inline' : ''} {className}"
		role="dialog"
		tabindex="-1"
		aria-label={ariaLabel ?? (title || ariaLabelledby ? undefined : t().sheet.panel)}
		aria-labelledby={ariaLabelledby ?? (ariaLabel || !title ? undefined : ids.part("title"))}
		aria-describedby={[description ? ids.part("description") : "", ariaDescribedby ?? ""].filter(Boolean).join(" ") || undefined}
		data-state={open ? "open" : "closed"}
		data-ca-blur="sheet"
		data-inline={inline ? "" : undefined}
		data-moving={moving ? "" : undefined}
		data-snap={points ? "" : undefined}
		style={panelStyle}
		{@attach presence.ref}
		{@attach modalLayer(() => ({ onDismiss: dismiss, initial: 'container', closing: !open, inline, history }))}
	>
		<!-- Pointer-only gesture surface; keyboard users dismiss with Escape or the close button. -->
		<div
			role="presentation"
			class="ca-sheet__grab"
			class:ca-sheet__grab--active={canSwipe}
			onpointerdown={onDragStart}
			onpointermove={onDragMove}
			onpointerup={onDragEnd}
			onpointercancel={onDragEnd}
		>
			<div class="ca-sheet__handle" aria-hidden="true"></div>
			{#if title || description}
				<div class="ca-sheet__header">
					<div class="ca-sheet__meta">
						{#if title}
							<h2 id={ids.part("title")} class="ca-sheet__title">{title}</h2>
						{/if}
						{#if description}
							<p id={ids.part("description")} class="ca-sheet__description">{description}</p>
						{/if}
					</div>
					<button type="button" class="ca-layer-close ca-sheet__close" aria-label={t().sheet.close} onclick={dismiss}>
						<X size={16} stroke-width={2} />
					</button>
				</div>
			{/if}
		</div>
		<div class="ca-sheet__body" use:scrollFocusable>
			{@render children()}
		</div>
		{#if footer}
			<div class="ca-sheet__footer">{@render footer()}</div>
		{/if}
	</dialog>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  	/* Mobile: bottom sheet, resting on the visual viewport's bottom edge (a floating browser bar or
  	   the keyboard covers the layout viewport's) */
  	:global(dialog.ca-sheet) {
  		inset: auto 0 var(--ca-viewport-gap, 0px) 0;
  		margin: 0;
  		width: 100%;
  		display: flex;
  		flex-direction: column;
  		--ca-sheet-max-height: 720px;
  		max-height: min(calc(var(--ca-app-h) * 0.88), var(--ca-sheet-max-height), calc(var(--ca-app-h) - var(--ca-inset-top, 0px)));
  		/* The `sheet` role, like Dialog and Drawer (#1299): the four --ca-sheet-* tokens reach it too. */
  		background: var(--ca-sheet-bg);
  		border: var(--ca-border-width) solid var(--ca-sheet-border);
  		border-bottom: none;
  		border-radius: var(--ca-radius-xl) var(--ca-radius-xl) 0 0;
  		box-shadow: var(--ca-sheet-shadow);
  		overflow: hidden;
  	}

  	/* Snap points: the panel is the height of its point (the body scrolls, the footer stays on screen). */
  	@media (max-width: 899.98px) {
  		:global(dialog.ca-sheet[data-snap]) {
  			height: var(--ca-sheet-h);
  		}
  	}
  	/* While a drag or its spring moves the panel the scrim's colour follows it (its opacity stays the open animation's). */
  	:global(dialog.ca-sheet[data-moving]::backdrop) {
  		background: color-mix(in oklab, var(--ca-scrim-color) calc(var(--ca-sheet-scrim, 1) * 100%), transparent);
  	}

  	:global(dialog.ca-sheet:not([open])) {
  		display: none;
  	}

  	:global(.ca-sheet[data-state="open"]) {
  		animation: ca-sheet-in var(--ca-enter-slow) var(--ca-ease-decelerate) both;
  	}
  	:global(.ca-sheet[data-state="closed"]) {
  		animation: ca-sheet-out var(--ca-enter-base) var(--ca-ease-standard) both;
  	}

  	/* Handle + header: the swipe-to-dismiss grab region. */
  	:global(.ca-sheet__grab) {
  		flex-shrink: 0;
  	}
  	:global(.ca-sheet__grab--active) {
  		touch-action: none;
  		user-select: none;
  		-webkit-user-select: none;
  	}
  	/* Swiping only exists in the bottom-sheet layout (the handle is hidden on desktop). */
  	@media (min-width: 900px) {
  		:global(.ca-sheet__grab--active) {
  			touch-action: auto;
  			user-select: auto;
  			-webkit-user-select: auto;
  		}
  	}

  	:global(.ca-sheet__handle) {
  		flex-shrink: 0;
  		--ca-sheet-handle-width: 36px;
  		width: var(--ca-sheet-handle-width);
  		height: var(--ca-space-1);
  		margin: var(--ca-space-2) auto var(--ca-space-1);
  		border-radius: var(--ca-radius-pill);
  		background: var(--ca-outline-default);
  	}

  	:global(.ca-sheet__header) {
  		display: flex;
  		align-items: flex-start;
  		justify-content: space-between;
  		gap: var(--ca-space-3);
  		padding: var(--ca-space-2) var(--ca-space-5) var(--ca-space-3);
  		flex-shrink: 0;
  	}

  	:global(.ca-sheet__meta) {
  		flex: 1;
  		min-width: 0;
  	}

  	:global(.ca-sheet__title) {
  		margin: 0;
  		font-size: var(--ca-font-size-h6);
  		font-family: var(--ca-font-display);
  		font-weight: var(--ca-font-weight-heading);
  		line-height: var(--ca-line-height-tight);
  		letter-spacing: var(--ca-heading-tracking);
  		text-transform: var(--ca-heading-case);
  		color: var(--ca-text-primary);
  	}

  	:global(.ca-sheet__description) {
  		margin: var(--ca-space-0-5) 0 0;
  		font-size: var(--ca-font-size-body2);
  		line-height: var(--ca-line-height-body);
  		color: var(--ca-text-secondary);
  	}

  	:global(.ca-sheet__close) {
  		margin-top: var(--ca-space-0-5);
  	}

  	:global(.ca-sheet__body) {
  		/* Content-sized base, not `flex: 1` (base 0): the panel has no height of its own, and Safari on
  		   iOS 26 sized it from that 0 base, collapsing the body (#1535). min-height: 0 still scrolls it. */
  		flex: 1 1 auto;
  		min-height: 0;
  		overflow-y: auto;
  		overscroll-behavior: contain;
  		padding: var(--ca-space-1) var(--ca-space-5) var(--ca-space-4);
  	}

  	:global(.ca-sheet__footer) {
  		flex-shrink: 0;
  		display: flex;
  		flex-direction: column;
  		gap: var(--ca-space-2);
  		padding: var(--ca-space-3) var(--ca-space-5) calc(var(--ca-space-3) + var(--ca-safe-bottom));
  		border-top: var(--ca-border-width) solid var(--ca-outline-subtle);
  	}

  	/* Without a footer the body itself pads for the home indicator. */
  	:global(.ca-sheet__body:last-child) {
  		padding-bottom: calc(var(--ca-space-5) + var(--ca-safe-bottom));
  	}

  	/* Desktop: centered dialog */
  	@media (min-width: 900px) {
  		:global(dialog.ca-sheet) {
  			inset: 0;
  			margin: auto;
  			--ca-sheet-width: 480px;
  			width: min(var(--ca-sheet-width), calc(100vw - 2 * var(--ca-space-4)));
  			height: fit-content;
  			max-height: calc(var(--ca-vh) * 0.85);
  			border: var(--ca-border-width) solid var(--ca-outline-subtle);
  			border-radius: var(--ca-radius-xl);
  		}
  		:global(.ca-sheet[data-state="open"]) {
  			animation: ca-sheet-fade-in var(--ca-enter-fast) var(--ca-ease-decelerate) both;
  		}
  		:global(.ca-sheet[data-state="closed"]) {
  			animation: ca-sheet-fade-out var(--ca-enter-fast) var(--ca-ease-standard) both;
  		}
  		:global(.ca-sheet__handle) {
  			display: none;
  		}
  		:global(.ca-sheet__header) {
  			padding-top: var(--ca-space-4);
  		}
  		:global(.ca-sheet__footer) {
  			flex-direction: row;
  			justify-content: flex-end;
  			padding-bottom: var(--ca-space-3);
  		}
  		:global(.ca-sheet__body:last-child) {
  			padding-bottom: var(--ca-space-5);
  		}
  	}

  	@keyframes ca-sheet-in {
  		from {
  			transform: translateY(100%);
  		}
  		to {
  			transform: translateY(0);
  		}
  	}
  	@keyframes ca-sheet-out {
  		from {
  			transform: translateY(0);
  		}
  		to {
  			transform: translateY(100%);
  		}
  	}
  	@keyframes ca-sheet-fade-in {
  		from {
  			opacity: 0;
  			transform: scale(0.97);
  		}
  		to {
  			opacity: 1;
  			transform: scale(1);
  		}
  	}
  	@keyframes ca-sheet-fade-out {
  		from {
  			opacity: 1;
  		}
  		to {
  			opacity: 0;
  		}
  	}

  	@media (prefers-reduced-motion: reduce) {
  		:global(.ca-sheet[data-state="open"]),
  		:global(.ca-sheet[data-state="closed"]) {
  			animation: none;
  		}
  	}
}
</style>
