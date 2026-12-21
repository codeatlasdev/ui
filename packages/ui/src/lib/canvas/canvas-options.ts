// The options of `Canvas` (its props apart from the snippets), kept out of the component so it stays one concern.
import type { HTMLAttributes } from "svelte/elements";
import type { History } from "./core/history.js";
import type { Endpoint, PortDef } from "./core/ports.js";
import type { Camera, CanvasDoc, CanvasNode, Rect } from "./core/types.js";
import type { ConnectCheck } from "./state.svelte.js";

/** What a node snippet is told besides the node. */
export interface NodeInfo {
	selected: boolean;
	focused: boolean;
	highlighted: boolean;
	/** The message of the error on this node (from `errors`), if any. */
	error?: string;
}

/**
 * What changed the document, the third argument of `onchange`. `move`: a drag or Alt+arrows; `delete`: Delete;
 * `undo` / `redo`: the canvas's own history; `edit`: anything committed through `api().commit` (a connection your
 * `onconnect` adds, a text edit), unless the call names a kind. Changes with the same `key` in a row are one gesture
 * (one drag), so an app with its own history records them as one step.
 */
export interface CanvasChange {
	kind: "move" | "delete" | "connect" | "edit" | "undo" | "redo";
	key?: string;
}

/** Other attributes go to the root `<div>`. */
export interface CanvasOptions extends Omit<
	HTMLAttributes<HTMLDivElement>,
	| "onchange"
	| "oncontextmenu"
	| "class"
	| "children"
	| "role"
	| "aria-roledescription"
	| "aria-label"
	| "tabindex"
	| "onlongpress"
> {
	/** The document: `{ nodes, edges }`, immutable. Bindable: every change replaces it. */
	doc?: CanvasDoc;
	/** Ids of the selected nodes and edges. Bindable. */
	selected?: string[];
	/** `{ x, y, z }`: screen = world * z + (x, y). Bindable. */
	camera?: Camera;
	/** Accessible name of the canvas. */
	label?: string;
	minZoom?: number;
	maxZoom?: number;
	/** The most a fit zooms in (the first view, Controls' fit, `api().fit()`), so a small flow is not shown at `maxZoom`. Default 1. */
	fitMaxZoom?: number;
	/** Grid (world units) nodes snap to while dragging and Alt+arrows move by. 0: none. Default 0. */
	grid?: number;
	/** Snap a dragged node to the edges and centres of the nodes near it, with guides. Default true. */
	snapObjects?: boolean;
	/** Pan and zoom only: no dragging nodes, connecting or deleting. */
	readonly?: boolean;
	/** A fixed stage (a poster, a layout): drawn as a sheet, the camera cannot leave it. No stage: infinite. */
	stage?: Rect;
	/** Dragging the background pans. Default true. */
	panOnDrag?: boolean;
	/** Dragging the background draws a selection box instead. Shift+drag does it either way. */
	selectionOnDrag?: boolean;
	/** The box selects a node it touches (`touch`, default) or contains. */
	marqueeMode?: "touch" | "contain";
	/** A mouse-wheel notch zooms (`zoom`, default) or pans. A trackpad scroll pans, a pinch zooms. */
	wheelMode?: "zoom" | "pan";
	/** The ports of a node: where handles are drawn and edges attach. */
	ports?: (node: CanvasNode) => PortDef[];
	/** Draw each port's `label` beside its handle. `false`: handles only, when the node draws its own outputs. Default true. */
	portLabels?: boolean;
	/** `undefined` when `from` may connect to `to`, else why not. Default: an output into another node's input. */
	canConnect?: ConnectCheck;
	/** The spoken and listed name of a node. Default: its `label`, `data.title`, `text` or id. */
	nodeLabel?: (node: CanvasNode) => string;
	/** Nodes a layer draws instead of the DOM (`ShapeLayer`): no element until selected or focused, still pressed, moved and reached by the keyboard. */
	layered?: (node: CanvasNode) => boolean;
	/** Ids drawn highlighted (a test path); an edge lights when both its ends are in it. */
	highlight?: string[];
	/** Node id to message: drawn with an error badge and read out with the node. */
	errors?: Record<string, string>;
	/** Where the camera starts: `all` fits every node, or a world rect (shown at `minZoom` or more). */
	initialView?: "all" | { rect: Rect; minZoom?: number } | false;
	/** Undo history; give one to share it with a list view or a toolbar. */
	history?: History<CanvasDoc>;
	/**
	 * Control+Z (Command+Z) on the canvas calls this instead of the canvas's own history: an app whose document
	 * lives elsewhere (an API graph with its own undo) keeps one history and needs no capture-phase key handler.
	 */
	onundo?: () => void;
	/** Control+Shift+Z or Control+Y on the canvas calls this instead of the canvas's own history. */
	onredo?: () => void;
	/** A connection was made by pointer or keyboard: add the edge. */
	onconnect?: (from: Endpoint, to: Endpoint) => void;
	/** Enter or a double click on a node. */
	onopen?: (node: CanvasNode) => void;
	/** The document changed: the new one, the one before, and what changed it (`kind`, and the gesture's `key`). */
	onchange?: (doc: CanvasDoc, previous: CanvasDoc, change: CanvasChange) => void;
	/** Right click, the menu key, or a long press on a touch screen: `node` is set when on one. */
	oncontextmenu?: (at: { x: number; y: number; node?: CanvasNode }) => void;
	class?: string;
}
