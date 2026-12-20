import { describe, expect, it } from "bun:test";
import {
	clampToExtent,
	fitBounds,
	panBy,
	screenToWorld,
	visibleRect,
	worldToScreen,
	ZOOM_STEP,
	zoomAt,
} from "../../src/lib/canvas/core/camera.js";
import {
	addEdge,
	addNode,
	moveNodes,
	nodeBounds,
	removeIds,
	uniqueId,
	updateNode,
} from "../../src/lib/canvas/core/doc.js";
import { History } from "../../src/lib/canvas/core/history.js";
import { canvasColor, fromJSONCanvas, toJSONCanvas } from "../../src/lib/canvas/core/jsoncanvas.js";
import { buildIndex } from "../../src/lib/canvas/core/rtree.js";
import { nearest, nearestInDirection, readingOrder } from "../../src/lib/canvas/core/select.js";
import { snapGrid, snapRect } from "../../src/lib/canvas/core/snap.js";
import type { CanvasDoc, Rect } from "../../src/lib/canvas/core/types.js";
import { normalizeWheel, wheelAction } from "../../src/lib/canvas/core/wheel.js";

// A small seeded generator, so a failure reproduces.
function rng(seed: number) {
	let s = seed;
	return () => {
		s = (s * 1664525 + 1013904223) % 4294967296;
		return s / 4294967296;
	};
}
const near = (a: number, b: number, eps = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(eps);
const LIMITS = { min: 0.1, max: 4 };
const VP = { width: 800, height: 600 };

describe("camera", () => {
	it("screen and world round-trip", () => {
		const r = rng(1);
		for (let i = 0; i < 200; i++) {
			const cam = { x: r() * 2000 - 1000, y: r() * 2000 - 1000, z: 0.1 + r() * 3.9 };
			const p = { x: r() * 5000 - 2500, y: r() * 5000 - 2500 };
			const back = screenToWorld(cam, worldToScreen(cam, p));
			near(back.x, p.x, 1e-6);
			near(back.y, p.y, 1e-6);
		}
	});

	it("zoomAt keeps the world point under the anchor", () => {
		const cam = { x: 120, y: -40, z: 1 };
		const anchor = { x: 300, y: 200 };
		const before = screenToWorld(cam, anchor);
		const next = zoomAt(cam, 1.7, anchor, LIMITS);
		const after = screenToWorld(next, anchor);
		near(after.x, before.x, 1e-9);
		near(after.y, before.y, 1e-9);
		near(next.z, 1.7);
	});

	it("zoomAt clamps to the limits and then moves nothing", () => {
		const top = zoomAt({ x: 5, y: 5, z: 3.9 }, 2, { x: 100, y: 100 }, LIMITS);
		expect(top.z).toBe(4);
		const stuck = zoomAt(top, 2, { x: 100, y: 100 }, LIMITS);
		expect(stuck).toEqual(top);
		expect(zoomAt({ x: 0, y: 0, z: 0.11 }, 0.1, { x: 0, y: 0 }, LIMITS).z).toBe(0.1);
	});

	it("panBy moves the screen position, not the zoom", () => {
		expect(panBy({ x: 10, y: 20, z: 2 }, 5, -5)).toEqual({ x: 15, y: 15, z: 2 });
	});

	it("visibleRect is the world area the viewport shows", () => {
		const v = visibleRect({ x: -200, y: -100, z: 2 }, VP);
		expect(v).toEqual({ x: 100, y: 50, width: 400, height: 300 });
	});

	it("fitBounds centres the rect inside the padding and obeys the limits", () => {
		const cam = fitBounds({ x: 0, y: 0, width: 400, height: 300 }, VP, {
			padding: 0,
			min: 0.1,
			max: 4,
		});
		near(cam.z, 2);
		const centre = worldToScreen(cam, { x: 200, y: 150 });
		near(centre.x, 400);
		near(centre.y, 300);
		const padded = fitBounds({ x: 0, y: 0, width: 400, height: 300 }, VP, {
			padding: 100,
			min: 0.1,
			max: 4,
		});
		near(padded.z, 4 / 3);
		const capped = fitBounds({ x: 0, y: 0, width: 10, height: 10 }, VP, { min: 0.1, max: 1 });
		expect(capped.z).toBe(1);
	});

	it("clampToExtent keeps a stage in view and centres a small one", () => {
		const stage: Rect = { x: 0, y: 0, width: 2000, height: 1000 };
		const far = clampToExtent({ x: 900, y: 900, z: 1 }, VP, stage);
		expect(far.x).toBe(0);
		expect(far.y).toBe(0);
		const away = clampToExtent({ x: -9000, y: -9000, z: 1 }, VP, stage);
		expect(away.x).toBe(VP.width - 2000);
		expect(away.y).toBe(VP.height - 1000);
		const small = clampToExtent({ x: 0, y: 0, z: 0.2 }, VP, stage);
		near(small.x, (VP.width - 2000 * 0.2) / 2);
		near(small.y, (VP.height - 1000 * 0.2) / 2);
	});
});

describe("wheel", () => {
	const base = { deltaX: 0, deltaMode: 0, ctrlKey: false, metaKey: false };

	it("reads lines and pages as pixels", () => {
		expect(normalizeWheel({ ...base, deltaY: 3, deltaMode: 1 }).dy).toBeCloseTo(100, 5);
		expect(normalizeWheel({ ...base, deltaY: 1, deltaMode: 2 }).dy).toBeGreaterThan(400);
		expect(normalizeWheel({ ...base, deltaY: 7, deltaX: -2 })).toEqual({ dx: -2, dy: 7 });
	});

	it("one mouse notch zooms by one step, in pixels or lines", () => {
		for (const e of [
			{ ...base, deltaY: -100 },
			{ ...base, deltaY: -3, deltaMode: 1 },
		]) {
			const a = wheelAction(e);
			expect(a.type).toBe("zoom");
			near((a as { factor: number }).factor, ZOOM_STEP, 1e-9);
		}
		near((wheelAction({ ...base, deltaY: 100 }) as { factor: number }).factor, 1 / ZOOM_STEP, 1e-9);
	});

	it("a pinch (ctrl+wheel, small deltas) zooms smoothly", () => {
		const a = wheelAction({ ...base, ctrlKey: true, deltaY: -4 });
		expect(a.type).toBe("zoom");
		near((a as { factor: number }).factor, Math.exp(0.04), 1e-9);
	});

	it("a trackpad scroll pans: fractional or sideways pixel deltas", () => {
		expect(wheelAction({ ...base, deltaY: 12.5 })).toEqual({ type: "pan", dx: -0, dy: -12.5 });
		expect(wheelAction({ ...base, deltaY: 30, deltaX: 8 })).toEqual({
			type: "pan",
			dx: -8,
			dy: -30,
		});
	});

	it("wheelMode pan turns a mouse notch into a pan", () => {
		expect(wheelAction({ ...base, deltaY: 100 }, "pan")).toEqual({ type: "pan", dx: -0, dy: -100 });
	});
});

describe("spatial index", () => {
	function items(n: number, seed: number) {
		const r = rng(seed);
		return Array.from({ length: n }, (_, i) => ({
			id: `n${i}`,
			rect: { x: r() * 10000, y: r() * 10000, width: 10 + r() * 300, height: 10 + r() * 200 },
		}));
	}
	const hitsRect = (a: Rect, b: Rect) =>
		a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;
	const within = (inner: Rect, outer: Rect) =>
		inner.x >= outer.x &&
		inner.y >= outer.y &&
		inner.x + inner.width <= outer.x + outer.width &&
		inner.y + inner.height <= outer.y + outer.height;

	it("search matches brute force, for touch and contain", () => {
		for (const n of [0, 1, 7, 100, 3000]) {
			const set = items(n, n + 3);
			const index = buildIndex(set);
			const r = rng(n + 99);
			for (let q = 0; q < 40; q++) {
				const area = { x: r() * 10000, y: r() * 10000, width: r() * 2500, height: r() * 2500 };
				const touch = set
					.filter((i) => hitsRect(i.rect, area))
					.map((i) => i.id)
					.sort();
				expect(index.search(area).sort()).toEqual(touch);
				const contain = set
					.filter((i) => within(i.rect, area))
					.map((i) => i.id)
					.sort();
				expect(index.search(area, "contain").sort()).toEqual(contain);
			}
		}
	});

	it("hit finds what is under a point, with a tolerance", () => {
		const index = buildIndex([
			{ id: "a", rect: { x: 0, y: 0, width: 100, height: 100 } },
			{ id: "b", rect: { x: 200, y: 0, width: 100, height: 100 } },
		]);
		expect(index.hit({ x: 50, y: 50 })).toEqual(["a"]);
		expect(index.hit({ x: 150, y: 50 })).toEqual([]);
		expect(index.hit({ x: 150, y: 50 }, 60).sort()).toEqual(["a", "b"]);
	});
});

describe("history", () => {
	it("undoes and redoes in order and clears redo on a new record", () => {
		const h = new History<number>();
		h.record(1);
		h.record(2);
		expect(h.canUndo).toBe(true);
		expect(h.undo(3)).toBe(2);
		expect(h.undo(2)).toBe(1);
		expect(h.undo(1)).toBeUndefined();
		expect(h.redo(1)).toBe(2);
		h.record(5);
		expect(h.canRedo).toBe(false);
		expect(h.redo(5)).toBeUndefined();
	});

	it("coalesces records with the same key into one step", () => {
		const h = new History<number>();
		h.record(1, "move");
		h.record(2, "move");
		h.record(3, "move");
		expect(h.undo(4)).toBe(1);
		expect(h.undo(1)).toBeUndefined();
		h.record(10, "move");
		h.record(11);
		h.record(12, "move");
		expect(h.undo(13)).toBe(12);
		expect(h.undo(12)).toBe(11);
		expect(h.undo(11)).toBe(10);
	});

	it("tells a listener after every change, so a toolbar can enable its buttons", () => {
		let calls = 0;
		const h = new History<number>(10, () => calls++);
		h.record(1);
		h.undo(2);
		h.redo(1);
		h.clear();
		expect(calls).toBe(4);
		h.undo(0);
		expect(calls).toBe(4);
	});

	it("keeps at most limit steps", () => {
		const h = new History<number>(3);
		for (let i = 0; i < 10; i++) h.record(i);
		let steps = 0;
		let cur = 10;
		for (let u = h.undo(cur); u !== undefined; u = h.undo(cur)) {
			cur = u;
			steps++;
		}
		expect(steps).toBe(3);
	});
});

describe("document operations", () => {
	const doc: CanvasDoc = {
		nodes: [
			{ id: "a", x: 0, y: 0, width: 100, height: 50 },
			{ id: "b", x: 200, y: 100, width: 100, height: 50 },
			{ id: "c", x: 400, y: 0, width: 100, height: 50 },
		],
		edges: [
			{ id: "e1", fromNode: "a", toNode: "b" },
			{ id: "e2", fromNode: "b", toNode: "c" },
		],
	};

	it("moveNodes replaces only the moved nodes", () => {
		const next = moveNodes(doc, ["b"], 10, -5);
		expect(next.nodes[1]).toEqual({ ...doc.nodes[1], x: 210, y: 95 });
		expect(next.nodes[0]).toBe(doc.nodes[0]);
		expect(next.nodes[2]).toBe(doc.nodes[2]);
		expect(next.edges).toBe(doc.edges);
		expect(doc.nodes[1].x).toBe(200);
	});

	it("removeIds drops nodes with their edges, and edges alone", () => {
		const next = removeIds(doc, ["b"]);
		expect(next.nodes.map((n) => n.id)).toEqual(["a", "c"]);
		expect(next.edges).toEqual([]);
		expect(removeIds(doc, ["e1"]).edges.map((e) => e.id)).toEqual(["e2"]);
		expect(removeIds(doc, []).nodes).toBe(doc.nodes);
	});

	it("addNode, addEdge and updateNode never mutate", () => {
		const n = addNode(doc, { id: "d", x: 1, y: 2, width: 3, height: 4 });
		expect(n.nodes.length).toBe(4);
		expect(doc.nodes.length).toBe(3);
		expect(addEdge(doc, { id: "e3", fromNode: "a", toNode: "c" }).edges.length).toBe(3);
		const u = updateNode(doc, "a", { x: 9 });
		expect(u.nodes[0].x).toBe(9);
		expect(doc.nodes[0].x).toBe(0);
		expect(updateNode(doc, "zzz", { x: 9 })).toBe(doc);
	});

	it("nodeBounds covers every node; none gives undefined", () => {
		expect(nodeBounds(doc.nodes)).toEqual({ x: 0, y: 0, width: 500, height: 150 });
		expect(nodeBounds([])).toBeUndefined();
	});

	it("uniqueId skips taken ids", () => {
		expect(uniqueId("n", ["n1", "n2"])).toBe("n3");
		expect(uniqueId("n", [])).toBe("n1");
	});
});

describe("spatial navigation", () => {
	const c = [
		{ id: "left", rect: { x: 0, y: 100, width: 100, height: 50 } },
		{ id: "mid", rect: { x: 200, y: 100, width: 100, height: 50 } },
		{ id: "right", rect: { x: 400, y: 100, width: 100, height: 50 } },
		{ id: "above", rect: { x: 210, y: -100, width: 100, height: 50 } },
		{ id: "below", rect: { x: 190, y: 300, width: 100, height: 50 } },
		{ id: "far-diagonal", rect: { x: 900, y: 900, width: 10, height: 10 } },
	];
	const mid = c[1].rect;

	it("goes to the nearest node in the direction", () => {
		const others = c.filter((i) => i.id !== "mid");
		expect(nearestInDirection(mid, "left", others)).toBe("left");
		expect(nearestInDirection(mid, "right", others)).toBe("right");
		expect(nearestInDirection(mid, "up", others)).toBe("above");
		expect(nearestInDirection(mid, "down", others)).toBe("below");
	});

	it("prefers the aligned node over a closer one off to the side", () => {
		const cand = [
			{ id: "aligned", rect: { x: 400, y: 100, width: 100, height: 50 } },
			{ id: "off", rect: { x: 320, y: 200, width: 100, height: 50 } },
		];
		expect(nearestInDirection(mid, "right", cand)).toBe("aligned");
	});

	it("returns undefined when nothing lies that way", () => {
		expect(nearestInDirection(mid, "left", [c[2]])).toBeUndefined();
		expect(nearestInDirection(mid, "up", [])).toBeUndefined();
	});

	it("nearest picks the closest by distance; reading order goes top-left to bottom-right", () => {
		expect(
			nearest(
				mid,
				c.filter((i) => i.id !== "mid")
			)
		).toBe("left");
		expect(readingOrder(c).map((i) => i.id)).toEqual([
			"above",
			"left",
			"mid",
			"right",
			"below",
			"far-diagonal",
		]);
	});
});

describe("snapping", () => {
	it("snapGrid rounds to the nearest multiple", () => {
		expect(snapGrid(13, 8)).toBe(16);
		expect(snapGrid(11, 8)).toBe(8);
		expect(snapGrid(-13, 8)).toBe(-16);
		expect(snapGrid(5.5, 0)).toBe(5.5);
	});

	it("snapRect aligns edges and centres within the threshold and reports guides", () => {
		const others = [{ x: 100, y: 0, width: 100, height: 100 }];
		const moving = { x: 104, y: 207, width: 60, height: 40 };
		const s = snapRect(moving, others, 6);
		expect(s.dx).toBe(-4);
		expect(s.dy).toBe(0);
		expect(s.guides.some((g) => g.axis === "x" && g.at === 100)).toBe(true);
		expect(s.guides.some((g) => g.axis === "y")).toBe(false);
	});

	it("snapRect does not snap an edge just past the threshold", () => {
		const s = snapRect(
			{ x: 106.5, y: 500, width: 60, height: 40 },
			[{ x: 100, y: 0, width: 100, height: 100 }],
			6
		);
		expect(s.dx).toBe(0);
		expect(s.guides).toEqual([]);
	});

	it("snapRect leaves the rect alone beyond the threshold", () => {
		const s = snapRect(
			{ x: 300, y: 300, width: 10, height: 10 },
			[{ x: 0, y: 0, width: 50, height: 50 }],
			6
		);
		expect(s).toEqual({ dx: 0, dy: 0, guides: [] });
	});

	it("snapRect aligns centres", () => {
		const s = snapRect(
			{ x: 0, y: 0, width: 100, height: 20 },
			[{ x: 120, y: 500, width: 200, height: 20 }],
			6
		);
		// moving centre x 50 vs other centre 220 is far; moving right edge 100 vs other left 120 is 20 away.
		expect(s.dx).toBe(0);
		const c = snapRect(
			{ x: 117, y: 0, width: 100, height: 20 },
			[{ x: 100, y: 500, width: 134, height: 20 }],
			6
		);
		expect(c.dx).toBe(0);
		const c2 = snapRect(
			{ x: 120, y: 0, width: 100, height: 20 },
			[{ x: 100, y: 500, width: 134, height: 20 }],
			6
		);
		// centres: 170 vs 167: snaps by -3
		expect(c2.dx).toBe(-3);
	});
});

describe("JSON Canvas", () => {
	const doc: CanvasDoc = {
		nodes: [
			{
				id: "a",
				type: "text",
				x: 0,
				y: 0,
				width: 250,
				height: 60,
				data: { text: "Hello" },
				color: "1",
			},
			{ id: "m", type: "message", x: 300, y: 40, width: 240, height: 90, data: { title: "Msg" } },
			{ id: "g", type: "group", x: -50, y: -50, width: 700, height: 400, label: "Group" },
		],
		edges: [
			{
				id: "e",
				fromNode: "a",
				fromPort: "out",
				toNode: "m",
				toPort: "in",
				label: "yes",
				color: "#ff0000",
			},
			{ id: "e2", fromNode: "m", fromSide: "right", toNode: "a", toSide: "left" },
		],
	};

	it("round-trips through the spec shape without loss", () => {
		expect(fromJSONCanvas(JSON.parse(JSON.stringify(toJSONCanvas(doc))))).toEqual(doc);
	});

	it("writes only spec node types, edge field names and integer positions", () => {
		const json = toJSONCanvas({
			nodes: [{ id: "x", type: "message", x: 1.4, y: 2.6, width: 10.2, height: 9.8 }],
			edges: [],
		}) as {
			nodes: {
				type: string;
				x: number;
				y: number;
				width: number;
				height: number;
				caType?: string;
			}[];
		};
		expect(json.nodes[0].type).toBe("text");
		expect(json.nodes[0].caType).toBe("message");
		expect([json.nodes[0].x, json.nodes[0].y, json.nodes[0].width, json.nodes[0].height]).toEqual([
			1, 3, 10, 10,
		]);
	});

	it("reads a plain spec document (text, file, link, group)", () => {
		const read = fromJSONCanvas({
			nodes: [
				{ id: "1", type: "text", text: "hi", x: 0, y: 0, width: 100, height: 40 },
				{ id: "2", type: "file", file: "a.md", x: 0, y: 100, width: 100, height: 40 },
			],
			edges: [{ id: "e", fromNode: "1", toNode: "2", toEnd: "arrow" }],
		});
		expect(read.nodes.map((n) => n.type)).toEqual(["text", "file"]);
		expect(read.nodes[0].text).toBe("hi");
		expect(read.edges[0].toEnd).toBe("arrow");
	});

	it("tolerates a missing or malformed document", () => {
		expect(fromJSONCanvas(null)).toEqual({ nodes: [], edges: [] });
		expect(fromJSONCanvas({ nodes: "x" })).toEqual({ nodes: [], edges: [] });
	});

	it("maps preset colors to theme tokens and keeps other colors", () => {
		expect(canvasColor("1")).toBe("var(--ca-semantic-error)");
		expect(canvasColor("6")).toBe("var(--ca-semantic-secondary)");
		expect(canvasColor("#abc123")).toBe("#abc123");
		expect(canvasColor(undefined)).toBeUndefined();
	});
});
