<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { sheet } from '../../i18n/groups/sheet.js';
	import { X } from "@lucide/svelte";
	import { createIds, createPresence } from "../../primitives/index.js";
	import { createVelocity } from "../../primitives/gesture.js";
	import { modalLayer } from "../Dialog/modal-layer.svelte.js";
	import { type Snippet, tick } from "svelte";
	import type { HTMLDialogAttributes } from "svelte/elements";
	import { Spring } from "svelte/motion";
	import { scrollFocusable } from "../../actions/scroll-focusable.js";
	import { reducedMotion } from "../../stores/reduced-motion.svelte";
	import '../layer-text.css';
	import "../Dialog/dialog.css";
	import { bodyDrag, leaves, nearestPoint } from "./drag.js";
	import { mediaBelow } from "../Layout/breakpoints.js";
	import "./sheet.css";
  const t = useMessages(sheet);

	/**
	 * Sheet: mobile-first bottom sheet.
	 *
	 * Below 900px it slides up from the bottom edge (drag handle, safe-area padding, rounded top);
	 * from 900px up it renders as a centered dialog. A native modal <dialog> supplies the top layer, inert
	 * page, focus restore, Escape, backdrop dismissal and scroll lock. Motion is off under reduced-motion.
	 *
	 * Swipe to dismiss: drag the handle or header down on the bottom sheet, or the body with a finger once nothing
	 * under it can scroll up. Past 30% of the panel height, or faster than 0.5 px/ms, closes it; else it springs back.
	 * Disabled under reduced-motion and in the centered desktop layout (tap/close button still work).
 * The scrim fades with the panel as it is dragged down.
 *
 * Snap points: `snapPoints={[0.5, 1]}` rests the bottom sheet at half and at full of its max height. It opens at
 * `snap` (bindable, default 0, an index into the points); a drag settles on the nearest point, a flick moves one
 * point in its direction, and a drag down from the lowest one dismisses. The footer stays on screen at every point.
	 *
	 * Usage: `<Sheet bind:open title="Switch session">…list…{#snippet footer()}…{/snippet}</Sheet>`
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
		/** The bar under the content. */ footer?: Snippet;
		/** Drag the handle, header or unscrolled body down to dismiss (bottom-sheet layout only). Default: true. */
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

	// Opened again after a drag took it away.
	$effect(() => void (open && offset.set(0, { instant: true })));

	const canSwipe = $derived(swipeToDismiss && !reducedMotion.value);
	/** Single close path (Escape, scrim, close button, swipe): flips `open` and fires `onclose`. */
	function dismiss() {
		if (!open) return;
		open = false;
		onclose?.();
	}

	/** The exit starts where the finger let go; a page that keeps the sheet open gets it back at rest. */
	const leave = () => (dismiss(), void tick().then(() => open && (offset.target = 0)));

	function onDragStart(e: PointerEvent) {
		// Swipe only applies to the bottom-sheet layout (handle is display:none on desktop).
		if (!canSwipe || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
		if ((e.target as HTMLElement).closest("button, a, input, textarea, select")) return;
		if (!(e.currentTarget as HTMLElement).offsetParent) return;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		start(e.clientX, e.clientY, e.timeStamp);
	}

	function start(x: number, y: number, t: number) {
		dragging = true;
		startY = lastY = y;
		startH = height.current;
		dragH = panel?.getBoundingClientRect().height || 1;
		velocity.reset(x, y, t);
		offset.set(0, { instant: true });
	}

	function move(x: number, y: number, t: number) {
		if (!dragging) return;
		velocity.push(x, y, t);
		lastY = y;
		const dy = y - startY;
		if (!points) return offset.set(Math.max(0, dy), { instant: true });
		// Above the lowest point the sheet grows and shrinks; below it the lowest sheet slides away.
		const want = startH - dy;
		const low = snapAt(0);
		height.set(Math.min(maxH, Math.max(low, want)), { instant: true });
		offset.set(Math.max(0, low - want), { instant: true });
	}

	function end(cancelled = false) {
		if (!dragging) return;
		dragging = false;
		if (cancelled) return void ((offset.target = 0), (height.target = snapAt(snap)));
		// Distance comes from the pointer, not `offset.current`: the Spring only advances on the next frame.
		if (!points) {
			const h = panel?.getBoundingClientRect().height ?? 0;
			if (leaves(lastY - startY, h, velocity.y)) return leave();
			offset.target = 0;
			return;
		}
		const want = startH - (lastY - startY);
		const low = snapAt(0);
		if (want < low && leaves(low - want, low, velocity.y)) return leave();
		// Where the release would carry the sheet, then the nearest point to that.
		snap = nearestPoint(points.map((_, i) => snapAt(i)), want - velocity.y * PROJECT_MS);
		height.target = snapAt(snap);
		offset.target = 0;
	}

	// The centered desktop dialog does not swipe.
	const enabled = () => canSwipe && matchMedia(mediaBelow("md")).matches;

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
		<!-- Pointer only (Escape and the button are the keyboard's). A drag whose `touchmove` nobody takes eats Chrome's next tap (#2866). -->
		<div
			role="presentation"
			class={['ca-sheet__grab', { 'ca-sheet__grab--active': canSwipe }]}
			onpointerdown={onDragStart}
			onpointermove={(e) => move(e.clientX, e.clientY, e.timeStamp)}
			onpointerup={() => end()}
			onpointercancel={() => end()}
			{@attach (el) => el.addEventListener("touchmove", (e) => dragging && e.preventDefault(), { passive: false })}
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
		<div class="ca-sheet__body" {@attach scrollFocusable()} {@attach bodyDrag({ enabled, start, move, end })}>
			{@render children()}
		</div>
		{#if footer}
			<div class="ca-sheet__footer">{@render footer()}</div>
		{/if}
	</dialog>
{/if}
