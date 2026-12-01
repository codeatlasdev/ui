// ─── @codeatlasdev/ui/canvas/board ────────────────────────────────────────────

export type { CanvasDoc } from "../core/types.js";
export { paintBoard, paintOps } from "./paint.js";
export { default as ShapeLayer } from "./ShapeLayer.svelte";
export type { Op, Palette } from "./shapes.js";
export {
	BOARD_TYPES,
	boardOps,
	DARK,
	LIGHT,
	opsToSvg,
	penNode,
	STICKY_SIZE,
	simplifyStroke,
	smoothPath,
	wrapLines,
} from "./shapes.js";
export type { Tool } from "./Whiteboard.svelte";
export { default as Whiteboard } from "./Whiteboard.svelte";
