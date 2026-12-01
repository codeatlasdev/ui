// ─── @codeatlasdev/ui/canvas ──────────────────────────────────────────────────

export { default as Background } from "./Background.svelte";
export type { NodeInfo } from "./Canvas.svelte";
export { default as Canvas } from "./Canvas.svelte";
export { default as CanvasPanel } from "./CanvasPanel.svelte";
export { default as Controls } from "./Controls.svelte";
export { useCanvas } from "./context.js";
export {
	clampToExtent,
	fitBounds,
	panBy,
	screenToWorld,
	visibleRect,
	worldToScreen,
	ZOOM_STEP,
	zoomAt,
} from "./core/camera.js";
export {
	addEdge,
	addNode,
	moveNodes,
	nodeBounds,
	removeIds,
	uniqueId,
	updateNode,
} from "./core/doc.js";
export { History } from "./core/history.js";
export { canvasColor, fromJSONCanvas, toJSONCanvas } from "./core/jsoncanvas.js";
export type { LayoutNode, LayoutOptions } from "./core/layout.js";
export { layeredLayout } from "./core/layout.js";
export type { Endpoint, PortDef, Rejection } from "./core/ports.js";
export { anchorOf, portAnchor, topologicalOrder } from "./core/ports.js";
export { assignLanes, defaultLeg, orthogonalPath } from "./core/route.js";
export type { SpatialIndex } from "./core/rtree.js";
export { buildIndex } from "./core/rtree.js";
export type { Direction } from "./core/select.js";
export { nearest, nearestInDirection, readingOrder } from "./core/select.js";
export type { Guide } from "./core/snap.js";
export { snapGrid, snapRect } from "./core/snap.js";
export type {
	Camera,
	CanvasDoc,
	CanvasEdge,
	CanvasNode,
	Point,
	Rect,
	Side,
	Size,
} from "./core/types.js";
export { normalizeWheel, wheelAction } from "./core/wheel.js";
export { default as Minimap } from "./Minimap.svelte";
export type { ConnectCheck } from "./state.svelte.js";
export { CanvasState } from "./state.svelte.js";
