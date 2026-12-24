import { describe, expect, it } from "bun:test";
import * as Y from "yjs";
import { boardOps, LIGHT, opsToSvg } from "../../src/lib/canvas/board/shapes.ts";
import { fromJSONCanvas } from "../../src/lib/canvas/core/jsoncanvas.ts";
import type { CanvasDoc } from "../../src/lib/canvas/core/types.ts";
import { exportSVG } from "../../src/lib/canvas/export.ts";
import { yCanvas } from "../../src/lib/canvas/yjs/index.ts";

const box = { x: 0, y: 0, width: 10, height: 10 };
const good = { ...box, id: "good", type: "sticky", color: "1" };
const bad = [
	{ ...box, id: "color", type: "sticky", color: 7 },
	{ ...box, id: "points", type: "pen", data: { points: ["a", 1, 2, 3] } },
	{ ...box, id: "odd", type: "pen", data: { points: [1, 2, 3] } },
	{ ...box, id: "stroke", type: "pen", data: { points: [1, 2], width: '1"/><script>' } },
	{ ...box, id: "x", type: "sticky", x: "0" },
	{ ...box, id: "size", type: "text", data: { size: Number.NaN } },
];
const paint = (doc: CanvasDoc) =>
	doc.nodes.map((n) => opsToSvg(boardOps(n, LIGHT))).join("") + exportSVG(doc);

describe("a board node from outside", () => {
	it("fromJSONCanvas leaves a bad one out and draws the rest", () => {
		const doc = fromJSONCanvas({
			nodes: [...bad, good],
			edges: [{ id: "e", fromNode: "good", toNode: "good", color: 7 }],
		});
		expect(doc.nodes.map((n) => n.id)).toEqual(["good"]);
		expect(doc.edges).toEqual([]);
		expect(paint(doc)).toContain("<rect");
	});

	it("yCanvas.read leaves a bad one out, and writing does not delete it for the others", () => {
		const ydoc = new Y.Doc();
		const map = ydoc.getMap<Y.Map<unknown>>("canvas:nodes");
		for (const { id, ...node } of [...bad, good]) map.set(id, new Y.Map(Object.entries(node)));
		const shared = yCanvas(ydoc);
		const doc = shared.read();
		expect(doc.nodes.map((n) => n.id)).toEqual(["good"]);
		expect(() => paint(doc)).not.toThrow();
		shared.write(doc);
		expect(map.size).toBe(bad.length + 1);
		shared.destroy();
	});
});
