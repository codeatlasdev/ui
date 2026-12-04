import { type Align, float, type Side } from "./floating.js";
import { opener, trapFocus } from "./focus.js";
import { lockScroll } from "./scroll-lock.js";

/**
 * The single layer stack. Every overlay (dialog, sheet, menu, popover, tooltip) goes through
 * `openLayer`, so there is one place for the top layer, Escape / outside press / focus-out, focus
 * restoration, scroll lock and the `layerchange` event hosts listen to.
 *
 * - `modal`   → `<dialog>.showModal()`: top layer, inert page, scroll locked, focus trapped.
 * - `popover` → `popover="manual"` + `showPopover()`: top layer, light dismiss handled by the stack.
 * - `hint`    → same element mode as `popover`, but it never takes Escape or outside presses
 *               (tooltips are closed by their trigger).
 * - `inline`  → an option of any kind: the element renders in place, outside the stack: no move to
 *               `<body>`, no `showModal()` / `showPopover()`, no focus trap, no scroll lock, no global
 *               Escape or outside-press ownership. It stays in its container (a re-themed island) and
 *               takes that container's tokens. Escape reports only while focus is inside it.
 *
 * The top layer replaces z-index: a layer opened later always paints above an earlier one, so a
 * menu inside a dialog is on top without any stacking contexts. `manual` (not `auto`) is
 * deliberate: with `auto` the browser light-dismisses on its own schedule and would race the stack
 * that decides which layer a press belongs to.
 */

export type LayerKind = "modal" | "popover" | "hint";
export type LayerDismissReason = "escape" | "outside" | "focus-outside";
export type LayerPositioning = "css" | "js";

export interface LayerOptions {
	kind: LayerKind;
	/** Called when Escape / an outside press / focus leaving asks to close. Never closes the layer itself. */
	onDismiss?(reason: LayerDismissReason): void;
	/** Close on Escape. Default true (ignored for hints). */
	escape?: boolean;
	/** Close on press outside (modal: on the scrim). Default true (ignored for hints). */
	outside?: boolean;
	/** Also report focus moving outside a popover. Default false (menus and popovers keep focus explicit). */
	focusOutside?: boolean;
	/** Positioning reference for popovers/hints. Always counts as "inside" for outside presses. */
	anchor?: Element | null;
	/** Extra elements treated as inside (e.g. a sub-trigger). */
	exclude?: () => Element[];
	side?: Side;
	align?: Align;
	sideOffset?: number;
	collisionPadding?: number;
	flip?: boolean;
	shift?: boolean;
	/** Make the layer as wide as the anchor. */
	sameWidth?: boolean;
	/** Force a positioning path. Default: CSS anchor positioning when supported, else floating-ui. */
	positioning?: LayerPositioning;
	/** Modal only: where focus lands on open. `'first'` = native, `'container'` = the dialog, an element, or `false`. */
	initialFocus?: "first" | "container" | HTMLElement | false;
	/** Modal only: runs once shown and focused. */
	onOpen?(el: HTMLElement): void;
	/**
	 * True once the owner has started closing the layer (its exit animation is playing) but has not
	 * called `close()` yet. A closing layer no longer owns Escape or presses, and no new layer is
	 * hosted in it: they go to the one below. Read live, so pass a getter over the owner's `open` state.
	 */
	closing?: () => boolean;
	/** Hand focus back to the opener (modal) or the anchor (popover) on close. Default true. */
	restoreFocus?: boolean;
	/** Leave a modal where it is declared. Default false: it is moved to `<body>` so it does not inherit typography. */
	inPlace?: boolean;
	/**
	 * Render in place, outside the layer stack: no top layer, no scroll lock, no focus trap, no global
	 * Escape or outside ownership (Escape pressed from inside the element still reports). For an island
	 * with its own theme or a preview frame. A popover anchors with `position: absolute`. Default false.
	 */
	inline?: boolean;
	/**
	 * Modal only: whether the overlay-history bridge (`bridgeOverlaysToHistory`) gives this layer a
	 * browser-history entry, so Back closes it. Default true; popovers, menus and hints never do.
	 */
	history?: boolean;
}

export interface LayerHandle {
	/** Re-run positioning (content size changed). */
	update(): void;
	/**
	 * Modal only: the owner started the exit animation. The layer leaves the stack and stops being modal
	 * at once (the page is interactive, scroll unlocked, focus handed back) while the node stays painted
	 * and inert until `close()` removes it. Idempotent; `close()` still has to be called.
	 */
	release?(): void;
	/** Remove the layer from the stack and the top layer. Idempotent. */
	close(): void;
}

export interface LayerInfo {
	kind: LayerKind;
	rect: DOMRect;
	/** Modal layers: counted by the overlay-history bridge (see `LayerOptions.history`). */
	history: boolean;
}

/** Detail of the `layerchange` event on `document`. */
export interface LayerChange {
	/** Open layers, bottom → top. */
	layers: LayerInfo[];
	count: number;
	/** At least one modal layer is open (the page behind is inert). */
	modal: boolean;
}

interface Entry {
	node: HTMLElement;
	kind: LayerKind;
	opts: LayerOptions;
	/** Popover/hint only, while hosted in a modal: a comment left in the owner's range where the node was declared. */
	home?: Comment;
	dismiss(type: "escape" | "pointerdown" | "focusin", e: Event): void;
}

/**
 * Open layers, bottom → top. Only the last interactive, non-closing one reacts to dismiss events.
 * A popover hosted in a modal ranks above it (it paints above and answers first), whichever opened first.
 */
const stack: Entry[] = [];
let listening = false;
/** Set by `layers.svelte.ts`: how the reactive store learns the stack changed. */
let onStack: (() => void) | undefined;
export function watchStack(fn: () => void) {
	onStack = fn;
}

/**
 * True while a modal layer (not one already closing) is open and `el` is not inside the topmost one:
 * hover-opened UI (tooltips, hover cards, menus, edge peeks) must stay shut then, because the page
 * behind a modal is inert and anything it opened would paint above or under the dialog the user is
 * working in. A trigger that lives inside that modal is allowed.
 */
export function modalBlocks(el?: Element | null): boolean {
	const host = topModal();
	return host !== undefined && !(el && host.contains(el));
}

const isClosing = (e: Entry) => e.opts.closing?.() === true;

function topModal(): HTMLElement | undefined {
	for (let i = stack.length - 1; i >= 0; i--)
		if (stack[i].kind === "modal" && !isClosing(stack[i])) return stack[i].node;
}

function topInteractive(): Entry | undefined {
	for (let i = stack.length - 1; i >= 0; i--)
		if (stack[i].kind !== "hint" && !isClosing(stack[i])) return stack[i];
}

/**
 * Dismisses the topmost interactive layer as if Escape had been pressed (the layer's own
 * `onDismiss("escape")` runs, so exit animations and `escape={false}` are honoured). Returns whether
 * a layer took it. The overlay-history bridge calls it when the browser's Back is pressed.
 */
export function dismissTopLayer(): boolean {
	const top = topInteractive();
	if (!top || top.opts.escape === false) return false;
	top.opts.onDismiss?.("escape");
	return true;
}

/**
 * `showModal()` makes everything outside the dialog inert, *including top-layer popovers*: a layer
 * must live inside the topmost open modal to stay interactive. Moves `entry` there (leaving a
 * comment where its owner declared it, or taking it back to that spot when no modal is open) and
 * re-enters the top layer so it paints above a modal that just opened. Moving a `popover="manual"`
 * element hides it, hence the re-show.
 */
function rehost(entry: Entry) {
	const el = entry.node;
	const host = topModal();
	if (host) {
		if (host.contains(el)) return;
		if (!entry.home) {
			entry.home = document.createComment("ca-layer");
			el.before(entry.home);
		}
		host.appendChild(el);
	} else if (entry.home) {
		// The dialog hosting this layer was removed with the layer inside (the node is detached): its
		// owner has already dropped or will drop it, and putting it back would resurrect it as a stray
		// copy in the page's flow, with no `popover` (#324).
		if (el.isConnected && entry.home.isConnected) entry.home.replaceWith(el);
		else {
			entry.home.remove();
			el.remove();
		}
		entry.home = undefined;
	} else return;
	if (el.isConnected && el.hasAttribute("popover") && !el.matches(":popover-open"))
		el.showPopover();
}

/**
 * Closing a popover/hint: put it back where its owner declared it. Dropped instead when its owner
 * is gone (the marker is detached) or already removed it: Svelte removes a hosted node from wherever
 * it sits before this runs, and putting it back would resurrect it as a stray, non-popover element.
 */
function restore(entry: Entry) {
	const { home, node } = entry;
	if (!home) return;
	if (home.isConnected && node.isConnected) home.replaceWith(node);
	else {
		home.remove();
		node.remove();
	}
	entry.home = undefined;
}

const onKeydown = (e: KeyboardEvent) => {
	if (e.key === "Escape" && !e.defaultPrevented) topInteractive()?.dismiss("escape", e);
};
const onPointerdown = (e: PointerEvent) => topInteractive()?.dismiss("pointerdown", e);
const onFocusin = (e: FocusEvent) => topInteractive()?.dismiss("focusin", e);

function listen(on: boolean) {
	if (on === listening) return;
	listening = on;
	const method = on ? "addEventListener" : "removeEventListener";
	document[method]("keydown", onKeydown as EventListener, true);
	document[method]("pointerdown", onPointerdown as EventListener, true);
	document[method]("focusin", onFocusin as EventListener, true);
}

function announce() {
	const layers = stack.map((l) => ({
		kind: l.kind,
		rect: l.node.getBoundingClientRect(),
		history: l.kind === "modal" && l.opts.history !== false,
	}));
	const detail: LayerChange = {
		layers,
		count: layers.length,
		modal: stack.some((l) => l.kind === "modal"),
	};
	document.dispatchEvent(new CustomEvent<LayerChange>("layerchange", { detail }));
	onStack?.();
}

/**
 * Subscribes to `layerchange`: fired on `document` whenever a layer opens or closes, with the open
 * layers and their rects. Hosts that draw outside the DOM (native views over a webview) park or
 * snapshot them from here. Returns the unsubscribe function.
 */
export function onLayerChange(listener: (change: LayerChange) => void): () => void {
	if (typeof document === "undefined") return () => {};
	const handler = (e: Event) => listener((e as CustomEvent<LayerChange>).detail);
	document.addEventListener("layerchange", handler);
	return () => document.removeEventListener("layerchange", handler);
}

/** CSS anchor positioning in the engine that is running (`position-area` is the part we rely on). */
function supportsAnchor() {
	return (
		typeof CSS !== "undefined" &&
		CSS.supports("position-area: bottom") &&
		CSS.supports("anchor-name: --a")
	);
}

let anchorSeq = 0;

/** `position-area` for a side + alignment, matching floating-ui's `side-align` placement. */
function areaFor(side: Side, align: Align) {
	const span =
		side === "top" || side === "bottom" ? ["span-right", "span-left"] : ["span-bottom", "span-top"];
	return align === "center" ? side : `${side} ${align === "start" ? span[0] : span[1]}`;
}

const OPPOSITE: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };

/** Which side of the anchor the layer ended up on, read from geometry (CSS fallbacks flip silently). */
function resolvedSide(anchor: DOMRect, layer: DOMRect, wanted: Side): Side {
	const above = layer.bottom <= anchor.top + 1;
	const below = layer.top >= anchor.bottom - 1;
	const left = layer.right <= anchor.left + 1;
	const right = layer.left >= anchor.right - 1;
	if (wanted === "top" || wanted === "bottom") return above ? "top" : below ? "bottom" : wanted;
	return left ? "left" : right ? "right" : wanted;
}

interface Placement {
	update(): void;
	stop(): void;
}

/** Calls `sync` when the anchor or the layer resizes, or the page scrolls or resizes; returns the undo. */
function follow(anchor: HTMLElement, node: HTMLElement, sync: () => void): () => void {
	const ro = new ResizeObserver(sync);
	for (const el of [anchor, node]) ro.observe(el);
	const on = (listen: typeof removeEventListener) => {
		listen("scroll", sync, true);
		listen("resize", sync);
	};
	on(addEventListener);
	return () => (ro.disconnect(), on(removeEventListener));
}

/** Anchors with CSS (`anchor-name` / `position-area` / `position-try-fallbacks`) and mirrors the resolved side onto `data-side`. */
function anchorWithCss(node: HTMLElement, anchor: HTMLElement, o: LayerOptions): Placement {
	const { side = "bottom", align = "start", sideOffset = 0, flip = true, sameWidth = false } = o;
	const name = `--ca-anchor-${++anchorSeq}`;
	const prevAnchorName = anchor.style.getPropertyValue("anchor-name");
	anchor.style.setProperty("anchor-name", name);

	node.style.setProperty("position-anchor", name);
	node.style.setProperty("position-area", areaFor(side, align));
	node.style.setProperty("inset", "auto");
	node.style.setProperty("margin", "0");
	node.style.setProperty(`margin-${OPPOSITE[side]}`, `${sideOffset}px`);
	node.style.setProperty(
		"position-try-fallbacks",
		flip ? (side === "top" || side === "bottom" ? "flip-block" : "flip-inline") : "none"
	);
	node.style.setProperty("--ca-anchor-width", `${anchor.getBoundingClientRect().width}px`);
	if (sameWidth) node.style.setProperty("width", "var(--ca-anchor-width)");

	let frame = 0;
	const sync = () => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => {
			const a = anchor.getBoundingClientRect();
			node.style.setProperty("--ca-anchor-width", `${a.width}px`);
			node.dataset.side = resolvedSide(a, node.getBoundingClientRect(), side);
			node.dataset.align = align;
		});
	};
	sync();
	const unfollow = follow(anchor, node, sync);

	return {
		update: sync,
		stop() {
			cancelAnimationFrame(frame);
			unfollow();
			if (prevAnchorName) anchor.style.setProperty("anchor-name", prevAnchorName);
			else anchor.style.removeProperty("anchor-name");
			for (const p of [
				"position-anchor",
				"position-area",
				"inset",
				"margin",
				`margin-${OPPOSITE[side]}`,
				"position-try-fallbacks",
				"width",
			])
				node.style.removeProperty(p);
		},
	};
}

/** floating-ui path. The element is a `fixed` top-layer box, so `float()` positions it from the viewport origin. */
function anchorWithJs(node: HTMLElement, anchor: HTMLElement, o: LayerOptions): Placement {
	const handle = float(anchor, node, o);
	return {
		update: handle.update,
		stop() {
			handle();
			for (const p of ["position", "inset", "margin", "translate", "width"])
				node.style.removeProperty(p);
		},
	};
}

/**
 * Anchors an in-place (non-top-layer) element. It is `position: absolute` in its container, so the
 * position is the anchor's box relative to the node's offset parent, recomputed on resize/scroll.
 * Flipping and shifting stay inside the container, not the viewport.
 */
function anchorInline(node: HTMLElement, anchor: HTMLElement, o: LayerOptions): Placement {
	const { side = "bottom", align = "start", sideOffset = 0, flip = true, sameWidth = false } = o;
	node.style.setProperty("position", "absolute");
	node.style.setProperty("inset", "0 auto auto 0");
	node.style.setProperty("margin", "0");
	let frame = 0;
	const place = () => {
		const host = node.offsetParent instanceof HTMLElement ? node.offsetParent : document.body;
		const h = host.getBoundingClientRect();
		const a = anchor.getBoundingClientRect();
		const n = node.getBoundingClientRect();
		const room = {
			top: a.top - h.top,
			bottom: h.bottom - a.bottom,
			left: a.left - h.left,
			right: h.right - a.right,
		};
		const need = side === "top" || side === "bottom" ? n.height : n.width;
		const wanted = room[side] - sideOffset;
		const resolved: Side =
			flip && wanted < need && room[OPPOSITE[side]] > room[side] ? OPPOSITE[side] : side;
		const vertical = resolved === "top" || resolved === "bottom";
		let x: number;
		let y: number;
		if (vertical) {
			y =
				resolved === "bottom"
					? a.bottom - h.top + sideOffset
					: a.top - h.top - n.height - sideOffset;
			x =
				align === "start"
					? a.left - h.left
					: align === "end"
						? a.right - h.left - n.width
						: a.left - h.left + (a.width - n.width) / 2;
		} else {
			x =
				resolved === "right"
					? a.right - h.left + sideOffset
					: a.left - h.left - n.width - sideOffset;
			y =
				align === "start"
					? a.top - h.top
					: align === "end"
						? a.bottom - h.top - n.height
						: a.top - h.top + (a.height - n.height) / 2;
		}
		const maxX = Math.max(0, h.width - n.width);
		const maxY = Math.max(0, h.height - n.height);
		node.style.setProperty(
			"translate",
			`${Math.round(Math.min(Math.max(x, 0), maxX))}px ${Math.round(Math.min(Math.max(y, 0), maxY))}px`
		);
		node.style.setProperty("--ca-anchor-width", `${a.width}px`);
		if (sameWidth) node.style.setProperty("width", "var(--ca-anchor-width)");
		node.dataset.side = resolved;
		node.dataset.align = align;
	};
	const sync = () => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(place);
	};
	place();
	const unfollow = follow(anchor, node, sync);
	return {
		update: sync,
		stop() {
			cancelAnimationFrame(frame);
			unfollow();
			for (const p of ["position", "inset", "margin", "translate", "width", "--ca-anchor-width"])
				node.style.removeProperty(p);
		},
	};
}

function placeAnchored(node: HTMLElement, o: LayerOptions): Placement {
	const anchor = o.anchor;
	if (!(anchor instanceof HTMLElement)) return { update() {}, stop() {} };
	if (o.inline) return anchorInline(node, anchor, o);
	const mode = o.positioning ?? (supportsAnchor() ? "css" : "js");
	return mode === "css" ? anchorWithCss(node, anchor, o) : anchorWithJs(node, anchor, o);
}

/** A press / focus target belongs to the layer, its anchor, or an explicit exclusion. */
function isInside(e: Entry, target: EventTarget | null) {
	if (!(target instanceof Node)) return false;
	const { anchor, exclude } = e.opts;
	return (
		e.node.contains(target) ||
		!!anchor?.contains(target) ||
		(exclude?.() ?? []).some((x) => x.contains(target))
	);
}

/** Pointer coordinates outside the dialog box = a press on `::backdrop` (dispatched to the dialog itself). */
function onScrim(dialog: HTMLElement, e: MouseEvent) {
	if (e.target !== dialog) return false;
	const r = dialog.getBoundingClientRect();
	return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

/**
 * The `inline` path of `openLayer`: shows `el` where it is declared and reports nothing globally.
 * A `<dialog>` opens non-modally (`show()`), anything else is just positioned. Escape reports only
 * while focus is inside the element (a keydown listener on it, never on `document`), and there is no
 * outside-press or focus-out handling, no scroll lock, no trap and no `layerchange`.
 */
function openInline(el: HTMLElement, options: LayerOptions): LayerHandle {
	const cleanups: Array<() => void> = [];
	let closed = false;
	if (el instanceof HTMLDialogElement) {
		const dialog = el;
		if (!dialog.open) dialog.show();
		const { initialFocus = "first", onOpen } = options;
		if (initialFocus instanceof HTMLElement) initialFocus.focus({ preventScroll: true });
		else if (initialFocus === "container" || initialFocus === false)
			dialog.focus({ preventScroll: true });
		onOpen?.(dialog);
		cleanups.push(() => {
			if (dialog.open) dialog.close();
		});
	}
	const placement = placeAnchored(el, options);
	cleanups.push(placement.stop);
	if (options.kind !== "hint" && options.escape !== false) {
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape" || e.defaultPrevented || options.closing?.()) return;
			e.stopPropagation();
			options.onDismiss?.("escape");
		};
		el.addEventListener("keydown", onKey);
		cleanups.push(() => el.removeEventListener("keydown", onKey));
	}
	return {
		update() {
			if (!closed) placement.update();
		},
		close() {
			if (closed) return;
			closed = true;
			while (cleanups.length) cleanups.pop()?.();
		},
	};
}

/**
 * Opens `el` as a layer and returns its handle. The element must exist already (it is not created
 * here); a `<dialog>` for `modal`, any element for `popover` / `hint`.
 *
 * Dismissal only *reports* (`onDismiss`): the caller flips its `open` state, so the exit animation
 * can play before `close()` removes the layer.
 */
export function openLayer(el: HTMLElement, options: LayerOptions): LayerHandle {
	// Server render, or a node its owner already removed (an effect re-running mid-teardown): nothing to show.
	if (typeof document === "undefined" || !el.isConnected) return { update() {}, close() {} };
	const { kind } = options;
	if (options.inline) return openInline(el, options);
	// Not `document.activeElement`: Safari leaves <body> or an ancestor focused after a tap on the opener.
	const restoreTo = opener();
	// The opener's nearest focusable ancestor, read now: once the opener is removed it has no parent to ask.
	const fallbackFocus = restoreTo?.parentElement?.closest<HTMLElement>(
		"[tabindex], a[href], button, input, select, textarea"
	);
	const cleanups: Array<() => void> = [];
	let closed = false;
	let released = false;
	let releaseModal: (() => void) | undefined;

	const entry: Entry = {
		node: el,
		kind,
		opts: options,
		dismiss(type, e) {
			if (type === "escape") {
				if (options.escape === false) return;
				e.stopPropagation();
				options.onDismiss?.("escape");
				return;
			}
			if (options.outside === false || kind === "modal") return;
			if (type === "focusin" && !options.focusOutside) return;
			if (isInside(entry, e.target)) return;
			options.onDismiss?.(type === "pointerdown" ? "outside" : "focus-outside");
		},
	};

	let update = () => {};

	if (kind === "modal") {
		if (!(el instanceof HTMLDialogElement))
			throw new TypeError("openLayer: a modal layer needs a <dialog>");
		const dialog = el;
		const { initialFocus = "first", onOpen } = options;
		if (!options.inPlace) {
			// A native <dialog> keeps inheriting text styles and descendant selectors from where it is
			// declared (prose margins, table cells, uppercase labels). At <body> it starts from the base theme.
			const marker = document.createComment("ca-layer");
			dialog.before(marker);
			document.body.appendChild(dialog);
			// Svelte only removes the nodes it placed: a node moved to <body> has left its range, so
			// destroying the owner's branch must remove it here (restoring it would resurrect it).
			cleanups.push(() => {
				dialog.remove();
				marker.remove();
			});
		}
		const unlock = lockScroll();
		// Capture focus before showModal() moves it; restoration is ours, not the trap's.
		const untrap = trapFocus(dialog, { initial: false, restore: false });
		releaseModal = () => {
			unlock();
			untrap();
			// Back to a plain, non-modal dialog: the top-layer modality (and the inert page) ends here,
			// the panel keeps painting for its exit but takes no pointer or focus.
			if (dialog.open) {
				dialog.close();
				dialog.inert = true;
				dialog.show();
			}
		};
		cleanups.push(unlock, untrap);
		if (!dialog.open) dialog.showModal();
		// `showModal()` already focused an `[autofocus]` descendant: the app asked for that field, so the
		// container does not take it back (#1229).
		const autofocused =
			dialog.contains(document.activeElement) && document.activeElement?.hasAttribute("autofocus");
		if ((initialFocus === "container" || initialFocus === false) && !autofocused)
			dialog.focus({ preventScroll: true });
		else if (initialFocus instanceof HTMLElement) initialFocus.focus({ preventScroll: true });
		onOpen?.(dialog);

		// Escape is owned by the stack's keydown path (it also covers Escape pressed while focus is in a
		// nested popover). The native `cancel` that follows must only be stopped: letting it through would
		// close() the element and skip the exit animation, and reporting it too would dismiss twice.
		const onCancel = (e: Event) => e.preventDefault();
		// Require the press to start on the scrim too: a drag from the panel onto it must not dismiss.
		let downOnScrim = false;
		const onDown = (e: PointerEvent) => {
			downOnScrim = onScrim(dialog, e);
		};
		const onClick = (e: MouseEvent) => {
			const hit = downOnScrim && onScrim(dialog, e);
			downOnScrim = false;
			if (hit && options.outside !== false) options.onDismiss?.("outside");
		};
		dialog.addEventListener("cancel", onCancel);
		dialog.addEventListener("pointerdown", onDown);
		dialog.addEventListener("click", onClick);
		cleanups.push(() => {
			dialog.removeEventListener("cancel", onCancel);
			dialog.removeEventListener("pointerdown", onDown);
			dialog.removeEventListener("click", onClick);
			if (dialog.open) dialog.close();
		});
	} else {
		// Inside the topmost open modal (see `rehost`); a later modal pulls it in, a closing one hands it on.
		rehost(entry);
		// Svelte removes only the nodes it placed: if the owner's range is gone (marker detached), a
		// node that was moved away must go with it rather than be resurrected at the old spot.
		cleanups.push(() => restore(entry));
		el.setAttribute("popover", "manual");
		if (!el.matches(":popover-open")) el.showPopover();
		const placement = placeAnchored(el, options);
		update = placement.update;
		cleanups.push(placement.stop);
		cleanups.push(() => {
			if (el.matches(":popover-open")) el.hidePopover();
			el.removeAttribute("popover");
		});
	}

	stack.push(entry);
	if (kind === "modal") {
		// A modal that opens over already-open popovers/hints takes them in so they stay interactive
		// above it. They also rank above it, so Escape reaches the menu first and the dialog second.
		const adopted = stack.filter((other) => other.kind !== "modal");
		for (const other of adopted) rehost(other);
		stack.splice(0, stack.length, ...stack.filter((other) => other.kind === "modal"), ...adopted);
	}
	listen(true);
	announce();

	/** Out of the stack (and out of the document listeners when it was the last layer). */
	function leave() {
		const i = stack.indexOf(entry);
		if (i >= 0) stack.splice(i, 1);
		if (!stack.length) listen(false);
		// Popovers hosted in this modal go to the next modal (or home) before it is removed with them inside.
		if (kind === "modal") for (const other of stack) if (other.kind !== "modal") rehost(other);
	}

	/**
	 * Focus returns to the opener. When the opener is gone (the screen it lived on changed while the
	 * layer closed) it goes to the nearest focusable ancestor the opener had, else the page's `#main`.
	 */
	function giveFocusBack() {
		if (options.restoreFocus === false) return;
		const target = kind === "modal" ? restoreTo : (options.anchor ?? restoreTo);
		if (!(target instanceof HTMLElement)) return;
		if (target.isConnected) return target.focus({ preventScroll: true });
		if (kind !== "modal") return;
		const fallback = fallbackFocus?.isConnected ? fallbackFocus : document.getElementById("main");
		fallback?.focus({ preventScroll: true });
	}

	return {
		update() {
			if (!closed) update();
		},
		release() {
			if (closed || released || !releaseModal) return;
			released = true;
			leave();
			releaseModal();
			giveFocusBack();
			announce();
		},
		close() {
			if (closed) return;
			closed = true;
			if (!released) leave();
			while (cleanups.length) cleanups.pop()?.();
			// Already left the stack and announced by `release()`: one `layerchange` per layer more or less.
			if (!released) {
				giveFocusBack();
				announce();
			}
		},
	};
}
