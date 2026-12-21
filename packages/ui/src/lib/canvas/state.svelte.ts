import { tick } from "svelte";
import { mediaUp } from "../components/Layout/breakpoints.js";
import type { canvas as canvasGroup } from "../i18n/groups/canvas.js";
import type { MessagesOf } from "../i18n/state.svelte.js";
import { announce } from "../utils/announce.js";
import { storageGet, storageSet } from "../utils/local-storage.js";
import type { CanvasChange } from "./canvas-options.js";
import {
	clampToExtent,
	fitBounds,
	panBy,
	screenToWorld,
	visibleRect,
	ZOOM_STEP,
	zoomAt,
} from "./core/camera.js";
import { moveNodes, nodeBounds, removeIds } from "./core/doc.js";
import { type EdgeGeometry, edgeEnds, edgeGeometry, laneEdges } from "./core/geometry.js";
import type { History } from "./core/history.js";
import type { Endpoint, PortDef, Rejection } from "./core/ports.js";
import { assignLanes } from "./core/route.js";
import { buildIndex, type SpatialIndex } from "./core/rtree.js";
import { nearest, readingOrder } from "./core/select.js";
import { type Guide, snapGrid, snapRect } from "./core/snap.js";
import type { Camera, CanvasDoc, CanvasNode, Point, Rect, Size } from "./core/types.js";

export type CanvasMessages = MessagesOf<[typeof canvasGroup]>["canvas"];
export type ConnectCheck = (from: Endpoint, to: Endpoint) => Rejection | undefined;

/** World margin kept rendered around the viewport, so a pan does not show empty edges before the next frame. */
const CULL_MARGIN = 240;
const MINIMAP_KEY = "ca-canvas:minimap";

export interface CanvasStateOptions {
	doc: () => CanvasDoc;
	setDoc: (doc: CanvasDoc) => void;
	camera: () => Camera;
	setCamera: (camera: Camera) => void;
	selected: () => string[];
	setSelected: (ids: string[]) => void;
	history: () => History<CanvasDoc>;
	ports: () => (node: CanvasNode) => PortDef[];
	canConnect: () => ConnectCheck | undefined;
	nodeLabel: () => ((node: CanvasNode) => string) | undefined;
	layered: () => ((node: CanvasNode) => boolean) | undefined;
	readonly: () => boolean;
	minZoom: () => number;
	maxZoom: () => number;
	fitMaxZoom: () => number;
	snapGrid: () => number;
	stage: () => Rect | undefined;
	wheelMode: () => "zoom" | "pan";
	t: () => CanvasMessages;
	onconnect: (from: Endpoint, to: Endpoint) => void;
	onopen: (node: CanvasNode) => void;
	onundo: () => (() => void) | undefined;
	onredo: () => (() => void) | undefined;
	onchange: (doc: CanvasDoc, previous: CanvasDoc, change: CanvasChange) => void;
}

export type { EdgeGeometry };

export class CanvasState {
	readonly o: CanvasStateOptions;
	size = $state<Size>({ width: 0, height: 0 });
	focusId = $state<string>();
	spaceDown = $state(false);
	panning = $state(false);
	guides = $state.raw<Guide[]>([]);
	marquee = $state.raw<Rect>();
	/** Keyboard or pointer connection in progress: the output and the targets it may reach. */
	connect = $state.raw<{ from: Endpoint; targets: Endpoint[]; index: number; preview?: Point }>();
	dragging = $state(false);
	/** The minimap is shown: the saved choice, else on from the `lg` step (it covers blocks on a small screen). */
	minimap = $state(
		storageGet<boolean | undefined>(MINIMAP_KEY, undefined) ??
			(typeof window !== "undefined" && window.matchMedia?.(mediaUp("lg")).matches === true)
	);
	/** The viewport element, set by `<Canvas>`. */
	el: HTMLElement | undefined;
	#lanes = new Map<string, number>();
	#dragSeq = 0;

	constructor(options: CanvasStateOptions) {
		this.o = options;
	}

	// ── derived views of the document ────────────────────────────────────────────
	nodeById = $derived.by(() => new Map(this.o.doc().nodes.map((n) => [n.id, n])));
	selectedSet = $derived.by(() => new Set(this.o.selected()));
	index = $derived.by<SpatialIndex>(() =>
		buildIndex(this.o.doc().nodes.map((n) => ({ id: n.id, rect: n })))
	);
	view = $derived.by(() => visibleRect(this.o.camera(), this.size));
	/** The tab stop: the focused node, else the first in reading order. */
	tabStop = $derived.by(() =>
		this.focusId && this.nodeById.has(this.focusId)
			? this.focusId
			: readingOrder(this.o.doc().nodes.map((n) => ({ id: n.id, rect: n as Rect })))[0]?.id
	);

	/** Ids that are DOM whatever a layer draws: selected, focused, connecting, and the tab stop (a layer has no focus). */
	#forced = $derived.by(() => {
		const keep = new Set(this.o.selected());
		if (this.focusId) keep.add(this.focusId);
		if (this.tabStop) keep.add(this.tabStop);
		if (this.connect)
			for (const t of [this.connect.from, ...this.connect.targets]) keep.add(t.node);
		return keep;
	});

	/** Ids near the viewport (a margin so a pan does not show empty edges before the next frame), plus the forced ones. */
	#near = $derived.by(() => {
		if (this.size.width === 0) return undefined;
		const m = CULL_MARGIN / this.o.camera().z;
		const area = {
			x: this.view.x - m,
			y: this.view.y - m,
			width: this.view.width + 2 * m,
			height: this.view.height + 2 * m,
		};
		return new Set(this.index.search(area));
	});

	/** Rendered nodes: those near the viewport plus the selected, focused and connecting ones, minus what a layer draws. */
	visibleNodes = $derived.by(() => {
		const near = this.#near;
		const layered = this.o.layered();
		const forced = this.#forced;
		return this.o
			.doc()
			.nodes.filter(
				(n) =>
					(near === undefined || near.has(n.id) || forced.has(n.id)) &&
					(!layered || forced.has(n.id) || !layered(n))
			);
	});

	/** The nodes a layer (Canvas2D) draws: layered ones near the viewport that are not DOM right now. */
	layerNodes = $derived.by(() => {
		const layered = this.o.layered();
		if (!layered) return [];
		const near = this.#near;
		const forced = this.#forced;
		return this.o
			.doc()
			.nodes.filter(
				(n) => layered(n) && !forced.has(n.id) && (near === undefined || near.has(n.id))
			);
	});

	/** The topmost layered node under a world point (a layer has no element to click). */
	hitLayered(p: Point): string | undefined {
		const layered = this.o.layered();
		if (!layered) return undefined;
		const ids = this.index.hit(p, 2 / this.o.camera().z);
		for (let i = ids.length - 1; i >= 0; i--) {
			const n = this.nodeById.get(ids[i]);
			if (n && layered(n)) return n.id;
		}
		return undefined;
	}

	laneInput = $derived.by(() =>
		laneEdges(this.o.doc().edges, (e) => edgeEnds(e, this.nodeById, this.o.ports()))
	);

	lanes = $derived.by(() => {
		const input = this.laneInput;
		if (input === undefined) return new Map<string, number>();
		if (this.dragging) return this.#lanes;
		this.#lanes = assignLanes(input);
		return this.#lanes;
	});

	/** Edges whose ends' box meets the rendered area, with their path. */
	visibleEdges = $derived.by<EdgeGeometry[]>(() => {
		const m = CULL_MARGIN / this.o.camera().z;
		const area = {
			x: this.view.x - m,
			y: this.view.y - m,
			width: this.view.width + 2 * m,
			height: this.view.height + 2 * m,
		};
		const culling = this.size.width > 0;
		const out: EdgeGeometry[] = [];
		for (const e of this.o.doc().edges) {
			const ends = edgeEnds(e, this.nodeById, this.o.ports());
			if (!ends) continue;
			if (culling) {
				const x1 = Math.min(ends.from.x, ends.to.x);
				const x2 = Math.max(ends.from.x, ends.to.x);
				const y1 = Math.min(ends.from.y, ends.to.y);
				const y2 = Math.max(ends.from.y, ends.to.y);
				if (x2 < area.x || x1 > area.x + area.width || y2 < area.y || y1 > area.y + area.height)
					continue;
			}
			out.push(edgeGeometry(e, ends, this.lanes.get(e.id)));
		}
		return out;
	});

	// ── names ────────────────────────────────────────────────────────────────────
	label(node: CanvasNode): string {
		const custom = this.o.nodeLabel();
		if (custom) return custom(node);
		const data = node.data;
		for (const v of [node.label, data?.title, data?.label, node.text])
			if (typeof v === "string" && v) return v;
		return node.id;
	}

	labelOf(id: string): string {
		const n = this.nodeById.get(id);
		return n ? this.label(n) : id;
	}

	toggleMinimap = () => {
		this.minimap = !this.minimap;
		storageSet(MINIMAP_KEY, this.minimap);
	};

	// ── camera ───────────────────────────────────────────────────────────────────
	get limits() {
		return { min: this.o.minZoom(), max: this.o.maxZoom() };
	}

	setCamera(next: Camera): void {
		const stage = this.o.stage();
		const c = stage && this.size.width > 0 ? clampToExtent(next, this.size, stage) : next;
		const cur = this.o.camera();
		if (c.x !== cur.x || c.y !== cur.y || c.z !== cur.z) this.o.setCamera(c);
	}

	panBy(dx: number, dy: number): void {
		this.setCamera(panBy(this.o.camera(), dx, dy));
	}

	/** `anchor` is in viewport pixels; default the centre. */
	zoomBy(
		factor: number,
		anchor: Point = { x: this.size.width / 2, y: this.size.height / 2 }
	): void {
		this.setCamera(zoomAt(this.o.camera(), factor, anchor, this.limits));
	}

	zoomIn = () => this.zoomBy(ZOOM_STEP);
	zoomOut = () => this.zoomBy(1 / ZOOM_STEP);

	/** Shows `rect` (default: every node), `padding` px clear; between the call's `minZoom` and `maxZoom` (default `fitMaxZoom`). */
	fit(rect?: Rect, o: { padding?: number; minZoom?: number; maxZoom?: number } = {}): void {
		const target = rect ?? nodeBounds(this.o.doc().nodes) ?? this.#stageOrOrigin();
		const min = Math.max(this.o.minZoom(), o.minZoom ?? 0);
		// The cap never undoes the call's own `minZoom`.
		const max = Math.max(min, Math.min(this.o.maxZoom(), o.maxZoom ?? this.o.fitMaxZoom()));
		this.setCamera(fitBounds(target, this.size, { padding: o.padding ?? 48, min, max }));
	}

	#stageOrOrigin(): Rect {
		return this.o.stage() ?? { x: 0, y: 0, width: this.size.width, height: this.size.height };
	}

	/** The world point under a client (page) coordinate, for a drop. */
	clientToWorld(clientX: number, clientY: number): Point {
		const r = this.el?.getBoundingClientRect();
		return screenToWorld(this.o.camera(), {
			x: clientX - (r?.left ?? 0),
			y: clientY - (r?.top ?? 0),
		});
	}

	/** World point at the centre of the viewport. */
	viewCenter(): Point {
		return screenToWorld(this.o.camera(), { x: this.size.width / 2, y: this.size.height / 2 });
	}

	/** Pans (never zooms) until `rect` is inside the viewport with `padding` px; instant, so reduced motion needs no branch. */
	reveal(rect: Rect, padding = 48): void {
		const c = this.o.camera();
		const left = rect.x * c.z + c.x;
		const top = rect.y * c.z + c.y;
		const right = left + rect.width * c.z;
		const bottom = top + rect.height * c.z;
		let dx = 0;
		let dy = 0;
		if (left < padding) dx = padding - left;
		else if (right > this.size.width - padding) dx = this.size.width - padding - right;
		if (top < padding) dy = padding - top;
		else if (bottom > this.size.height - padding) dy = this.size.height - padding - bottom;
		if (dx || dy) this.panBy(dx, dy);
	}

	// ── selection and focus ──────────────────────────────────────────────────────
	select(ids: string[], mode: "set" | "toggle" | "add" = "set"): void {
		const cur = this.o.selected();
		let next = ids;
		if (mode === "toggle") {
			const set = new Set(cur);
			for (const id of ids) set.has(id) ? set.delete(id) : set.add(id);
			next = [...set];
		} else if (mode === "add") next = [...new Set([...cur, ...ids])];
		if (next.length === cur.length && next.every((id, i) => id === cur[i])) return;
		this.o.setSelected(next);
	}

	/** Moves keyboard focus to a node, pans it into view, and speaks its place unless `speak` is false. */
	async focusNode(id: string, speak = true): Promise<void> {
		const node = this.nodeById.get(id);
		if (!node) return;
		this.focusId = id;
		this.reveal(node);
		if (speak) {
			const order = readingOrder(this.o.doc().nodes.map((n) => ({ id: n.id, rect: n as Rect })));
			const i = order.findIndex((n) => n.id === id);
			announce(this.o.t().focused(this.label(node), i + 1, order.length));
		}
		await this.#focusElement(id);
	}

	/** Gives keyboard focus to the element of a node once it is rendered (a node a layer draws gets one when it is focused). */
	async #focusElement(id: string): Promise<void> {
		await tick();
		document
			.querySelector<HTMLElement>(`[data-ca-canvas-node="${CSS.escape(id)}"]`)
			?.focus({ preventScroll: true });
	}

	/** A press on a node a layer draws: selected and focused like any node, without moving the camera. */
	pressLayered(id: string): void {
		this.focusId = id;
		void this.#focusElement(id);
	}

	// ── document changes ─────────────────────────────────────────────────────────
	/** Applies a new document as one undo step (steps with the same `key` in a row merge); `kind` goes to `onchange`. */
	commit(next: CanvasDoc, key?: string, kind: CanvasChange["kind"] = "edit"): void {
		const prev = this.o.doc();
		if (this.o.readonly() || next === prev) return;
		this.o.history().record(prev, key);
		this.o.setDoc(next);
		this.o.onchange(next, prev, { kind, key });
	}

	undo = () => this.#step("undo");
	redo = () => this.#step("redo");

	/** The app's `onundo` / `onredo` when it keeps the history, else the canvas's own. */
	#step(kind: "undo" | "redo"): void {
		const own = kind === "undo" ? this.o.onundo() : this.o.onredo();
		if (own) return own();
		const h = this.o.history();
		const doc = kind === "undo" ? h.undo(this.o.doc()) : h.redo(this.o.doc());
		const t = this.o.t();
		if (doc === undefined) return announce(kind === "undo" ? t.nothingToUndo : t.nothingToRedo);
		this.#restore(doc, kind === "undo" ? t.undone : t.redone, kind);
	}

	#restore(doc: CanvasDoc, message: string, kind: "undo" | "redo"): void {
		const prev = this.o.doc();
		this.o.setDoc(doc);
		this.o.onchange(doc, prev, { kind });
		const ids = new Set([...doc.nodes.map((n) => n.id), ...doc.edges.map((e) => e.id)]);
		this.o.setSelected(this.o.selected().filter((id) => ids.has(id)));
		if (this.focusId && !doc.nodes.some((n) => n.id === this.focusId)) this.focusId = undefined;
		announce(message);
	}

	/** Moves nodes by whole world units from `from` (the document as the move began). Merges with the move before it. */
	moveFrom(from: CanvasDoc, ids: string[], dx: number, dy: number, key: string): void {
		this.commit(moveNodes(from, ids, dx, dy), key, "move");
	}

	nextDragKey(): string {
		return `drag:${++this.#dragSeq}`;
	}

	/** Alt + arrows: moves the selection (or the focused node) and says where it is now. */
	moveByKeys(dx: number, dy: number): void {
		const ids = this.o.selected().filter((id) => this.nodeById.has(id));
		const targets = ids.length ? ids : this.focusId ? [this.focusId] : [];
		if (targets.length === 0) return;
		const doc = this.o.doc();
		const grid = this.o.snapGrid() || 8;
		this.commit(moveNodes(doc, targets, dx * grid, dy * grid), `keys:${targets.join(",")}`, "move");
		const first = this.nodeById.get(targets[0]);
		if (!first) return;
		this.reveal(first);
		announce(this.o.t().moved(this.label(first), Math.round(first.x), Math.round(first.y)));
	}

	/** Snaps a dragged rect to the grid, then to other nodes; sets the guides to draw. Returns the correction. */
	snapDrag(rect: Rect, movingIds: Set<string>, objects: boolean): Point {
		const grid = this.o.snapGrid();
		let dx = grid ? snapGrid(rect.x, grid) - rect.x : 0;
		let dy = grid ? snapGrid(rect.y, grid) - rect.y : 0;
		this.guides = [];
		if (objects) {
			const z = this.o.camera().z;
			const near = this.index
				.search({
					x: rect.x - 40,
					y: rect.y - 40,
					width: rect.width + 80,
					height: rect.height + 80,
				})
				.filter((id) => !movingIds.has(id))
				.map((id) => this.nodeById.get(id) as Rect);
			const s = snapRect(rect, near, 6 / z);
			if (s.dx !== 0 || s.guides.some((g) => g.axis === "x")) dx = s.dx;
			if (s.dy !== 0 || s.guides.some((g) => g.axis === "y")) dy = s.dy;
			this.guides = s.guides;
		}
		return { x: dx, y: dy };
	}

	deleteSelection(): void {
		if (this.o.readonly()) return;
		const doc = this.o.doc();
		const picked = this.o.selected();
		const ids = picked.length ? picked : this.focusId ? [this.focusId] : [];
		if (ids.length === 0) return;
		const gone = new Set(ids);
		const focused = this.focusId ? this.nodeById.get(this.focusId) : undefined;
		const next = removeIds(doc, ids);
		if (next === doc) return;
		const label = ids.length === 1 ? this.labelOf(ids[0]) : "";
		this.commit(next, undefined, "delete");
		this.o.setSelected([]);
		const remaining = next.nodes.map((n) => ({ id: n.id, rect: n as Rect }));
		const from = focused ?? (doc.nodes.find((n) => gone.has(n.id)) as Rect | undefined);
		const neighbour = from ? nearest(from, remaining) : remaining[0]?.id;
		this.focusId = undefined;
		announce(ids.length === 1 ? this.o.t().removed(label) : this.o.t().removedMany(ids.length));
		// Focus never falls to <body>: it moves to the nearest node left, or back to the canvas itself.
		if (neighbour) void this.focusNode(neighbour, false);
		else
			void tick().then(() =>
				document.querySelector<HTMLElement>("[data-ca-canvas]")?.focus({ preventScroll: true })
			);
	}

	// ── connecting ───────────────────────────────────────────────────────────────
	check(from: Endpoint, to: Endpoint): Rejection | undefined {
		const custom = this.o.canConnect();
		if (custom) return custom(from, to);
		if (from.node === to.node) return "self";
		const a = this.nodeById.get(from.node);
		const b = this.nodeById.get(to.node);
		const fa =
			a &&
			this.o
				.ports()(a)
				.find((p) => p.id === from.port);
		const tb =
			b &&
			this.o
				.ports()(b)
				.find((p) => p.id === to.port);
		if (!fa || !tb) return "unknown";
		return fa.kind === "source" && tb.kind === "target" ? undefined : "direction";
	}

	outputsOf(id: string): PortDef[] {
		const n = this.nodeById.get(id);
		return n
			? this.o
					.ports()(n)
					.filter((p) => p.kind === "source")
			: [];
	}

	targetsFor(from: Endpoint): Endpoint[] {
		const found: Endpoint[] = [];
		for (const n of readingOrder(
			this.o.doc().nodes.map((node) => ({ id: node.id, rect: node as Rect, node }))
		)) {
			for (const p of this.o.ports()(n.node)) {
				if (p.kind !== "target") continue;
				const to = { node: n.id, port: p.id };
				if (this.check(from, to) === undefined) found.push(to);
			}
		}
		return found;
	}

	portLabel(e: Endpoint): string {
		const n = this.nodeById.get(e.node);
		const p =
			n &&
			this.o
				.ports()(n)
				.find((x) => x.id === e.port);
		return p?.label ?? e.port;
	}

	startConnect(nodeId: string, port?: string): void {
		if (this.o.readonly()) return;
		const outs = this.outputsOf(nodeId);
		const out = outs.find((p) => p.id === port) ?? outs[0];
		if (!out) {
			announce(this.o.t().connectNoOutput);
			return;
		}
		this.#setConnect({ node: nodeId, port: out.id }, 0, true);
	}

	#setConnect(from: Endpoint, index: number, start: boolean): void {
		const targets = this.targetsFor(from);
		const t = this.o.t();
		if (targets.length === 0) {
			this.connect = undefined;
			announce(t.connectNone);
			return;
		}
		const i = ((index % targets.length) + targets.length) % targets.length;
		this.connect = { from, targets, index: i };
		const to = targets[i];
		const where = t.connectTarget(this.labelOf(to.node), this.portLabel(to), i + 1, targets.length);
		announce(
			start ? `${t.connectStart(this.labelOf(from.node), this.portLabel(from))} ${where}` : where
		);
	}

	/** `target`: step through the valid targets; `output`: change which output of the node connects. */
	stepConnect(kind: "target" | "output", delta: 1 | -1): void {
		const c = this.connect;
		if (!c) return;
		if (kind === "target") {
			this.#setConnect(c.from, c.index + delta, false);
			return;
		}
		const outs = this.outputsOf(c.from.node);
		if (outs.length < 2) return;
		const at = outs.findIndex((p) => p.id === c.from.port);
		const next = outs[(at + delta + outs.length) % outs.length];
		this.#setConnect({ node: c.from.node, port: next.id }, 0, false);
		announce(this.o.t().connectOutput(next.label ?? next.id));
	}

	confirmConnect(): void {
		const c = this.connect;
		if (!c) return;
		const to = c.targets[c.index];
		this.connect = undefined;
		this.o.onconnect(c.from, to);
		announce(this.o.t().connected(this.labelOf(c.from.node), this.labelOf(to.node)));
	}

	cancelConnect(speak = true): void {
		if (!this.connect) return;
		this.connect = undefined;
		if (speak) announce(this.o.t().connectCancelled);
	}

	/** Finishes a pointer connection onto `to`, or says why it is refused. */
	dropConnect(from: Endpoint, to: Endpoint | undefined): void {
		if (!to) return;
		const why = this.check(from, to);
		if (why) {
			announce(this.o.t().rejected[why]);
			return;
		}
		this.o.onconnect(from, to);
		announce(this.o.t().connected(this.labelOf(from.node), this.labelOf(to.node)));
	}
}
