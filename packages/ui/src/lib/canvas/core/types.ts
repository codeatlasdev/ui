export interface Point {
	x: number;
	y: number;
}
export interface Size {
	width: number;
	height: number;
}
export interface Rect extends Point, Size {}
export type Side = "top" | "right" | "bottom" | "left";

/** A node of the document. Unknown fields travel with it (JSON Canvas round trip). */
export interface CanvasNode {
	id: string;
	/** What it is (`text`, `group`, a block type of a flow…). */
	type?: string;
	x: number;
	y: number;
	width: number;
	height: number;
	/** Your payload: the canvas never reads it. */
	data?: Record<string, unknown>;
	/** A hex color or a preset `"1"` to `"6"` (see `canvasColor`). */
	color?: string;
	[extra: string]: unknown;
}

export interface CanvasEdge {
	id: string;
	fromNode: string;
	fromPort?: string;
	fromSide?: Side;
	toNode: string;
	toPort?: string;
	toSide?: Side;
	label?: string;
	color?: string;
	[extra: string]: unknown;
}

export interface CanvasDoc {
	nodes: CanvasNode[];
	edges: CanvasEdge[];
}

/** Screen = world * z + (x, y). */
export interface Camera {
	x: number;
	y: number;
	z: number;
}
