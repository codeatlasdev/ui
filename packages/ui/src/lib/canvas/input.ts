import { screenToWorld, ZOOM_STEP } from "./core/camera.js";
import type { Endpoint } from "./core/ports.js";
import type { CanvasDoc, Point, Rect } from "./core/types.js";
import { wheelAction } from "./core/wheel.js";
import type { CanvasState } from "./state.svelte.js";

/** Elements inside a node that keep their own pointer behaviour: a drag there must not move the node. */
const OWN_POINTER = "input, textarea, select, button, a[href], [contenteditable], [data-nodrag]";
const DRAG_SLOP = 3;

/** WebKit's `gesture*` events (a trackpad pinch in Safari). They are not in lib.dom. */
interface GestureLike extends Event {
	scale: number;
	clientX: number;
	clientY: number;
}

export interface InputOptions {
	/** Drag on the background pans (default) instead of staying still. */
	panOnDrag: () => boolean;
	/** Drag on the background draws a selection box instead of panning. */
	selectionOnDrag: () => boolean;
	/** A node touched by the marquee counts when it overlaps (`touch`) or is inside (`contain`). */
	marqueeMode: () => "touch" | "contain";
	snapObjects: () => boolean;
}

type Gesture =
	| { kind: "pan"; id: number; last: Point; moved: boolean }
	| { kind: "marquee"; id: number; start: Point; additive: boolean }
	| {
			kind: "drag";
			id: number;
			start: Point;
			from: CanvasDoc;
			ids: string[];
			key: string;
			started: boolean;
			origin: Rect;
			shiftKey: boolean;
	  }
	| { kind: "connect"; id: number; from: Endpoint };

/**
 * Pointer, wheel and Safari-gesture input of the viewport: pan, zoom, pinch, marquee, node drag and
 * connection drag. Every drag holds pointer capture on the viewport, so it keeps going outside it.
 */
export function bindInput(el: HTMLElement, s: CanvasState, opts: InputOptions): () => void {
	const pointers = new Map<number, Point>();
	// A pointer that is already gone (a cancelled touch, a synthetic event) cannot be captured: that is not an error.
	const capture = (id: number) => {
		try {
			el.setPointerCapture(id);
		} catch {
			/* nothing to capture */
		}
	};
	const release = (id: number) => {
		try {
			el.releasePointerCapture(id);
		} catch {
			/* already released */
		}
	};
	let gesture: Gesture | undefined;
	let pinch: { dist: number; centre: Point } | undefined;

	const local = (e: { clientX: number; clientY: number }): Point => {
		const r = el.getBoundingClientRect();
		return { x: e.clientX - r.left, y: e.clientY - r.top };
	};
	const world = (p: Point) => screenToWorld(s.o.camera(), p);
	const reset = () => {
		s.panning = false;
		s.dragging = false;
		s.marquee = undefined;
		s.guides = [];
		if (s.connect?.preview) s.connect = undefined;
		gesture = undefined;
	};

	function onWheel(e: WheelEvent) {
		if ((e.target as Element | null)?.closest("[data-nowheel]")) return;
		e.preventDefault();
		const a = wheelAction(e, s.o.wheelMode());
		if (a.type === "zoom") s.zoomBy(a.factor, local(e));
		else s.panBy(a.dx, a.dy);
	}

	let lastScale = 1;
	const onGestureStart = (e: Event) => {
		e.preventDefault();
		lastScale = 1;
	};
	const onGestureChange = (e: Event) => {
		e.preventDefault();
		const g = e as GestureLike; // WebKit-only event type, absent from lib.dom
		s.zoomBy(g.scale / lastScale, local(g));
		lastScale = g.scale;
	};

	function startPinch() {
		const [a, b] = [...pointers.values()];
		pinch = {
			dist: Math.hypot(a.x - b.x, a.y - b.y),
			centre: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
		};
	}

	function onPointerDown(e: PointerEvent) {
		if (!e.isPrimary && e.pointerType !== "touch") return;
		const target = e.target as Element;
		// Floating panels and the minimap handle their own pointer: no pan, no marquee under them.
		if (target.closest("[data-nodrag]") && !target.closest("[data-ca-canvas-node]")) return;
		pointers.set(e.pointerId, local(e));
		if (pointers.size === 2) {
			// A second finger turns whatever was going on into a pinch.
			reset();
			startPinch();
			return;
		}
		if (pointers.size > 2 || (e.pointerType === "mouse" && e.button > 1)) return;
		const port = target.closest<HTMLElement>("[data-port]");
		const nodeEl = target.closest<HTMLElement>("[data-ca-canvas-node]");
		const edgeEl = target.closest<HTMLElement>("[data-edge-id]");
		const readonly = s.o.readonly();

		if (port && nodeEl && !readonly) {
			const from = {
				node: nodeEl.dataset.caCanvasNode as string,
				port: port.dataset.port as string,
			};
			s.connect = { from, targets: [], index: 0, preview: world(local(e)) };
			gesture = { kind: "connect", id: e.pointerId, from };
			capture(e.pointerId);
			e.preventDefault();
			return;
		}
		// A node a layer draws has no element to press: find it by position, unless an edge was pressed.
		const id = nodeEl?.dataset.caCanvasNode ?? (edgeEl ? undefined : s.hitLayered(world(local(e))));
		if (id) {
			if (!target.closest(OWN_POINTER) || target === nodeEl) {
				if (e.shiftKey || e.ctrlKey || e.metaKey) s.select([id], "toggle");
				else if (!s.selectedSet.has(id)) s.select([id]);
			}
			if (nodeEl) s.focusId = id;
			else s.pressLayered(id);
			if (readonly || target.closest(OWN_POINTER)) return;
			const picked = s.o.selected().includes(id)
				? s.o.selected().filter((x) => s.nodeById.has(x))
				: [id];
			const origin = s.nodeById.get(id) as Rect;
			gesture = {
				kind: "drag",
				id: e.pointerId,
				start: world(local(e)),
				from: s.o.doc(),
				ids: picked,
				key: s.nextDragKey(),
				started: false,
				origin: { ...origin },
				shiftKey: e.shiftKey,
			};
			return;
		}
		if (edgeEl) {
			s.select([edgeEl.dataset.edgeId as string], e.shiftKey ? "toggle" : "set");
			return;
		}
		// Background.
		el.focus({ preventScroll: true });
		capture(e.pointerId);
		const wantsPan =
			e.button === 1 || s.spaceDown || (opts.panOnDrag() && !opts.selectionOnDrag() && !e.shiftKey);
		if (wantsPan) {
			gesture = { kind: "pan", id: e.pointerId, last: local(e), moved: false };
			s.panning = true;
			e.preventDefault();
		} else {
			gesture = { kind: "marquee", id: e.pointerId, start: local(e), additive: e.shiftKey };
		}
	}

	function onPointerMove(e: PointerEvent) {
		if (!pointers.has(e.pointerId)) return;
		const p = local(e);
		pointers.set(e.pointerId, p);
		if (pointers.size === 2 && pinch) {
			const [a, b] = [...pointers.values()];
			const dist = Math.hypot(a.x - b.x, a.y - b.y);
			const centre = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
			if (pinch.dist > 0) s.zoomBy(dist / pinch.dist, pinch.centre);
			s.panBy(centre.x - pinch.centre.x, centre.y - pinch.centre.y);
			pinch = { dist, centre };
			return;
		}
		const g = gesture;
		if (!g || g.id !== e.pointerId) return;
		if (g.kind === "pan") {
			s.panBy(p.x - g.last.x, p.y - g.last.y);
			g.last = p;
			g.moved = true;
		} else if (g.kind === "marquee") {
			const x = Math.min(g.start.x, p.x);
			const y = Math.min(g.start.y, p.y);
			const box = { x, y, width: Math.abs(p.x - g.start.x), height: Math.abs(p.y - g.start.y) };
			if (!s.marquee && box.width < DRAG_SLOP && box.height < DRAG_SLOP) return;
			s.marquee = box;
			const a = world({ x: box.x, y: box.y });
			const b = world({ x: box.x + box.width, y: box.y + box.height });
			const ids = s.index.search(
				{ x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y },
				opts.marqueeMode()
			);
			s.select(g.additive ? [...new Set([...s.o.selected(), ...ids])] : ids);
		} else if (g.kind === "drag") {
			const w = world(p);
			let dx = w.x - g.start.x;
			let dy = w.y - g.start.y;
			if (!g.started) {
				if (Math.hypot(dx, dy) * s.o.camera().z < DRAG_SLOP) return;
				g.started = true;
				s.dragging = true;
				// Captured only once it is a drag: a plain click on a node keeps its own target.
				capture(e.pointerId);
			}
			const moved = { ...g.origin, x: g.origin.x + dx, y: g.origin.y + dy };
			const fix = s.snapDrag(
				moved,
				new Set(g.ids),
				opts.snapObjects() && !e.altKey && g.ids.length === 1
			);
			dx += fix.x;
			dy += fix.y;
			s.moveFrom(g.from, g.ids, dx, dy, g.key);
		} else if (g.kind === "connect") {
			s.connect = { from: g.from, targets: [], index: 0, preview: world(p) };
		}
	}

	function onPointerUp(e: PointerEvent) {
		const had = pointers.delete(e.pointerId);
		release(e.pointerId);
		if (pinch && pointers.size < 2) pinch = undefined;
		const g = gesture;
		if (!had || !g || g.id !== e.pointerId) return;
		if (g.kind === "connect") {
			const under = document
				.elementFromPoint(e.clientX, e.clientY)
				?.closest<HTMLElement>("[data-port]");
			const owner = under?.closest<HTMLElement>("[data-ca-canvas-node]");
			const to =
				under && owner
					? { node: owner.dataset.caCanvasNode as string, port: under.dataset.port as string }
					: undefined;
			s.connect = undefined;
			// Dragged from an input to an output: the edge still runs from the output.
			const reversed =
				to && s.check(g.from, to) === "direction" && s.check(to, g.from) === undefined;
			if (to) s.dropConnect(reversed ? to : g.from, reversed ? g.from : to);
		} else if (g.kind === "pan" && !g.moved && s.o.selected().length) s.select([]);
		else if (g.kind === "marquee" && !s.marquee && !g.additive && s.o.selected().length)
			s.select([]);
		reset();
	}

	function onDblClick(e: MouseEvent) {
		if ((e.target as Element).closest("[data-ca-canvas-node], [data-port], [data-edge-id]")) return;
		s.zoomBy(ZOOM_STEP, local(e));
	}

	function onKeyUpDown(e: KeyboardEvent) {
		if (e.key !== " ") return;
		s.spaceDown = e.type === "keydown";
	}

	el.addEventListener("wheel", onWheel, { passive: false });
	el.addEventListener("gesturestart", onGestureStart);
	el.addEventListener("gesturechange", onGestureChange);
	el.addEventListener("pointerdown", onPointerDown);
	el.addEventListener("pointermove", onPointerMove);
	el.addEventListener("pointerup", onPointerUp);
	el.addEventListener("pointercancel", onPointerUp);
	el.addEventListener("dblclick", onDblClick);
	el.addEventListener("keydown", onKeyUpDown);
	el.addEventListener("keyup", onKeyUpDown);
	return () => {
		el.removeEventListener("wheel", onWheel);
		el.removeEventListener("gesturestart", onGestureStart);
		el.removeEventListener("gesturechange", onGestureChange);
		el.removeEventListener("pointerdown", onPointerDown);
		el.removeEventListener("pointermove", onPointerMove);
		el.removeEventListener("pointerup", onPointerUp);
		el.removeEventListener("pointercancel", onPointerUp);
		el.removeEventListener("dblclick", onDblClick);
		el.removeEventListener("keydown", onKeyUpDown);
		el.removeEventListener("keyup", onKeyUpDown);
	};
}
