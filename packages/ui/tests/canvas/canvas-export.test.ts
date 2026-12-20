import { afterAll, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { boardOps, opsToSvg } from "../../src/lib/canvas/board/shapes.js";
import { routeDoc } from "../../src/lib/canvas/core/geometry.js";
import type { CanvasDoc, CanvasNode } from "../../src/lib/canvas/core/types.js";
import { EXPORT_LIGHT, exportBounds, exportSVG } from "../../src/lib/canvas/export.js";

// DOM only for this file (the XML parser); `afterAll` removes it so other unit files keep a bare Bun global.
GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const doc: CanvasDoc = {
	nodes: [
		{ id: "a", x: 0, y: 0, width: 200, height: 64, data: { title: "Start <here> & now" } },
		{ id: "b", x: 400, y: 120, width: 200, height: 64, color: "4", data: { title: "Reply" } },
		{ id: "g", type: "group", x: -40, y: -40, width: 700, height: 300, label: "Group" },
	],
	edges: [
		{ id: "e1", fromNode: "a", fromPort: "out", toNode: "b", toPort: "in", label: "yes & no" },
	],
};

const parse = (svg: string) => new DOMParser().parseFromString(svg, "image/svg+xml");

describe("exportSVG", () => {
	it("is well-formed XML even when names and labels carry markup", () => {
		const d = parse(exportSVG(doc));
		expect(d.querySelector("parsererror")).toBeNull();
		expect(d.querySelector("svg")?.namespaceURI).toBe("http://www.w3.org/2000/svg");
		const text = [...d.querySelectorAll("text")].map((t) => t.textContent).join("|");
		expect(text).toContain("Start <here> & now");
		expect(text).toContain("yes & no");
	});

	it("escapes markup in text, so it cannot become an element of the picture", () => {
		const svg = exportSVG(doc);
		expect(svg).not.toContain("<here>");
		expect(svg).toContain("Start &lt;here&gt; &amp; now");
		expect(svg).toContain("yes &amp; no");
	});

	it("draws every node and every edge once, the edge on the path the canvas routes", () => {
		const d = parse(exportSVG(doc));
		expect(d.querySelectorAll("[data-node]").length).toBe(3);
		expect(d.querySelectorAll("[data-edge]").length).toBe(1);
		const drawn = d.querySelector("[data-edge='e1'] path")?.getAttribute("d");
		expect(drawn).toBe(routeDoc(doc)[0].d);
	});

	it("frames the nodes with the padding: the view box contains every node", () => {
		const d = parse(exportSVG(doc, { padding: 10 }));
		const [x, y, w, h] = (d.querySelector("svg")?.getAttribute("viewBox") ?? "")
			.split(" ")
			.map(Number);
		for (const n of doc.nodes) {
			expect(n.x).toBeGreaterThanOrEqual(x + 10 - 1e-6);
			expect(n.y).toBeGreaterThanOrEqual(y + 10 - 1e-6);
			expect(n.x + n.width).toBeLessThanOrEqual(x + w - 10 + 1e-6);
			expect(n.y + n.height).toBeLessThanOrEqual(y + h - 10 + 1e-6);
		}
		expect(d.querySelector("svg")?.getAttribute("width")).toBe(String(w));
	});

	it("an empty document is a valid picture, not NaN", () => {
		const svg = exportSVG({ nodes: [], edges: [] });
		expect(svg).not.toContain("NaN");
		expect(svg).not.toContain("Infinity");
		const b = exportBounds({ nodes: [], edges: [] });
		expect(b.width).toBeGreaterThan(0);
		expect(b.height).toBeGreaterThan(0);
	});

	it("maps preset colors to the theme and has no custom property a file could not read", () => {
		const svg = exportSVG(doc);
		expect(svg).toContain(EXPORT_LIGHT.presets[3]);
		expect(svg).not.toContain("var(");
	});

	it("leaves the page transparent when asked, and paints it otherwise", () => {
		expect(exportSVG(doc)).toContain(`fill="${EXPORT_LIGHT.background}"`);
		expect(exportSVG(doc, { background: false })).not.toContain(
			`fill="${EXPORT_LIGHT.background}"`
		);
	});

	it("draws a node of yours with renderNode, and the default box for the rest", () => {
		const board: CanvasDoc = {
			nodes: [
				{ id: "s", type: "sticky", x: 0, y: 0, width: 160, height: 160, data: { text: "Hi" } },
				{ id: "n", x: 300, y: 0, width: 200, height: 64, data: { title: "Plain" } },
			],
			edges: [],
		};
		const svg = exportSVG(board, {
			renderNode: (n: CanvasNode, theme) =>
				n.type === "sticky" ? opsToSvg(boardOps(n, theme)) : undefined,
		});
		const d = parse(svg);
		expect(d.querySelector("[data-node='s'] rect")?.getAttribute("fill")).toBe(
			EXPORT_LIGHT.presets[2]
		);
		expect(d.querySelector("[data-node='n'] text")?.textContent).toBe("Plain");
	});

	it("keeps an edge to a missing node out of the picture", () => {
		const svg = exportSVG({
			...doc,
			edges: [...doc.edges, { id: "x", fromNode: "a", toNode: "gone" }],
		});
		expect(parse(svg).querySelectorAll("[data-edge]").length).toBe(1);
	});
});
