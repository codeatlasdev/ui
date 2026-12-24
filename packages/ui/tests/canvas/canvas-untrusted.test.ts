import { describe, expect, it } from "bun:test";
import * as Y from "yjs";
import { boardOps, LIGHT, opsToSvg } from "../../src/lib/canvas/board/shapes.ts";
import { fromJSONCanvas } from "../../src/lib/canvas/core/jsoncanvas.ts";
import type { CanvasDoc } from "../../src/lib/canvas/core/types.ts";
import { exportSVG } from "../../src/lib/canvas/export.ts";
import { yCanvas } from "../../src/lib/canvas/yjs/index.ts";

const box = { x: 0, y: 0, width: 10, height: 10 };
const good = { ...box, id: "good", type: "sticky", color: "1" };
// What a saved board may hold (JSON writes NaN as `null`) and what nobody should have written.
const bad = [
	{ ...box, id: "color", type: "sticky", color: 7 },
	{ ...box, id: "nullish", type: "sticky", color: null, width: null, x: "10" },
	{ ...box, id: "points", type: "pen", data: { points: ["a", { toString: 1 }, 2, null] } },
	{ ...box, id: "odd", type: "pen", data: { points: [1, 2, 3] } },
	{ ...box, id: "stroke", type: "pen", data: { points: [1, 2], width: '1"/><script>' } },
	{ ...box, id: "size", type: "text", data: { size: Number.NaN, text: "hi" } },
];
const ids = [...bad, good].map((n) => n.id);
const paint = (doc: CanvasDoc) =>
	doc.nodes.map((n) => opsToSvg(boardOps(n, LIGHT))).join("") + exportSVG(doc);
const check = (doc: CanvasDoc) => {
	expect(doc.nodes.map((n) => n.id).sort()).toEqual([...ids].sort());
	const mended = doc.nodes.find((n) => n.id === "nullish");
	expect([mended?.x, mended?.width, "color" in (mended ?? {})]).toEqual([0, 250, false]);
	expect("color" in (doc.nodes.find((n) => n.id === "color") ?? {})).toBe(false);
	const svg = paint(doc);
	expect(svg).toContain("<rect");
	expect(svg).not.toMatch(/script|NaN/);
};

describe("a board record from outside", () => {
	it("fromJSONCanvas mends what it can and leaves out only what has no id or ends", () => {
		const json = {
			nodes: [...bad, good, { ...box }],
			edges: [
				{ id: "e", fromNode: "good", toNode: "good", color: null },
				{ id: "open", fromNode: "good" },
			],
		};
		const doc = fromJSONCanvas(json);
		check(doc);
		expect(doc.edges).toEqual([{ id: "e", fromNode: "good", toNode: "good" }]);
		expect(json.edges[0]?.color).toBeNull();
	});

	it("yCanvas.read does the same, and writing does not delete what it left out", () => {
		const ydoc = new Y.Doc();
		const map = ydoc.getMap<Y.Map<unknown>>("canvas:nodes");
		for (const { id, ...node } of [...bad, good]) map.set(id, new Y.Map(Object.entries(node)));
		const edges = ydoc.getMap<Y.Map<unknown>>("canvas:edges");
		edges.set("open", new Y.Map([["fromNode", "good"]]));
		const shared = yCanvas(ydoc);
		const doc = shared.read();
		check(doc);
		shared.write(doc);
		expect([map.size, edges.size]).toEqual([ids.length, 1]);
		shared.destroy();
	});
});
