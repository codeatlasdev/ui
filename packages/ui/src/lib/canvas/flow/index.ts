// ─── @codeatlasdev/ui/canvas/flow ─────────────────────────────────────────────

export type { CanvasDoc, CanvasEdge, CanvasNode } from "../core/types.js";
export type {
	BlockSpec,
	Blocks,
	Endpoint,
	IsValidConnection,
	PortSpec,
	Rejection,
} from "./blocks.js";
export { checkConnection, defineBlocks, portsOf, validTargets } from "./blocks.js";
export type { FlowIssue } from "./FlowEditor.svelte";
export { default as FlowEditor } from "./FlowEditor.svelte";
export type { PaletteItem } from "./Palette.svelte";
export { default as Palette } from "./Palette.svelte";
export { flowStart, placeFree } from "./start.js";
