import { describe, expect, it } from "bun:test";
import * as Y from "yjs";
import type { CanvasDoc, CanvasNode } from "../../src/lib/canvas/core/types.js";
import { presence, type RemoteCursor, yCanvas } from "../../src/lib/canvas/yjs/index.js";

// #801: two people on one board. The binding maps each node and edge to a Y.Map (property-level
// last-writer-wins, like Figma), so two edits to different properties of one node both survive.

const node = (id: string, x = 0, y = 0, extra: Partial<CanvasNode> = {}): CanvasNode => ({
	id,
	x,
	y,
	width: 200,
	height: 80,
	...extra,
});
const empty: CanvasDoc = { nodes: [], edges: [] };

/** Two documents joined by a pipe that delivers updates only when `sync` is called: offline edits, then a merge. */
function pair() {
	const a = new Y.Doc();
	const b = new Y.Doc();
	const sync = () => {
		const ua = Y.encodeStateAsUpdate(a, Y.encodeStateVector(b));
		const ub = Y.encodeStateAsUpdate(b, Y.encodeStateVector(a));
		Y.applyUpdate(b, ua, "remote");
		Y.applyUpdate(a, ub, "remote");
	};
	return { a, b, sync, ca: yCanvas(a), cb: yCanvas(b) };
}

function rng(seed: number) {
	let s = seed;
	return () => {
		s = (s * 1664525 + 1013904223) % 4294967296;
		return s / 4294967296;
	};
}

describe("yCanvas", () => {
	it("what one side writes, the other reads, node for node", () => {
		const { ca, cb, sync } = pair();
		const doc: CanvasDoc = {
			nodes: [
				node("a", 10, 20, { type: "message", data: { title: "Hi" }, color: "3" }),
				node("b", 300, 0),
			],
			edges: [{ id: "e", fromNode: "a", fromPort: "out", toNode: "b", toPort: "in", label: "yes" }],
		};
		ca.write(doc);
		sync();
		expect(cb.read()).toEqual(doc);
	});

	it("reads back the order nodes were written in, even for ids that sort the other way", () => {
		const { ca, cb, sync } = pair();
		ca.write({ nodes: [node("z"), node("m"), node("a")], edges: [] });
		sync();
		expect(cb.read().nodes.map((n) => n.id)).toEqual(["z", "m", "a"]);
	});

	it("two edits to different properties of one node both survive (property-level merge)", () => {
		const { ca, cb, sync } = pair();
		ca.write({ nodes: [node("n", 0, 0)], edges: [] });
		sync();
		// Offline: A moves it, B renames it.
		ca.write({ nodes: [node("n", 50, 60)], edges: [] });
		cb.write({ nodes: [node("n", 0, 0, { data: { title: "Renamed" } })], edges: [] });
		sync();
		const merged = ca.read().nodes[0];
		expect(merged).toMatchObject({ x: 50, y: 60, data: { title: "Renamed" } });
		expect(cb.read()).toEqual(ca.read());
	});

	it("a node deleted on one side and moved on the other is gone, with its edges' ends intact", () => {
		const { ca, cb, sync } = pair();
		ca.write({ nodes: [node("a"), node("b")], edges: [] });
		sync();
		ca.write({ nodes: [node("a")], edges: [] });
		cb.write({ nodes: [node("a"), node("b", 99, 99)], edges: [] });
		sync();
		expect(ca.read().nodes.map((n) => n.id)).toEqual(["a"]);
		expect(cb.read()).toEqual(ca.read());
	});

	it("keeps the object of a node that did not change, so a render sees what is new", () => {
		const y = yCanvas(new Y.Doc());
		y.write({ nodes: [node("a"), node("b")], edges: [] });
		const before = y.read();
		y.write({ nodes: [node("a"), node("b", 5, 5)], edges: [] });
		const after = y.read();
		expect(after.nodes[0]).toBe(before.nodes[0]);
		expect(after.nodes[1]).not.toBe(before.nodes[1]);
	});

	it("writing the state it already has changes nothing and makes no update", () => {
		const d = new Y.Doc();
		const y = yCanvas(d);
		const doc: CanvasDoc = { nodes: [node("a")], edges: [] };
		y.write(doc);
		let updates = 0;
		d.on("update", () => updates++);
		y.write({ nodes: [node("a")], edges: [] });
		expect(updates).toBe(0);
	});

	it("observe reports remote changes, never the writer's own", () => {
		const { ca, cb, sync } = pair();
		const seen: string[][] = [];
		const stop = cb.observe((d) => seen.push(d.nodes.map((n) => n.id)));
		cb.write({ nodes: [node("mine")], edges: [] });
		expect(seen).toEqual([]);
		ca.write({ nodes: [node("theirs")], edges: [] });
		sync();
		expect(seen).toHaveLength(1);
		expect(seen[0].sort()).toEqual(["mine", "theirs"]);
		stop();
		ca.write({ nodes: [node("theirs"), node("later")], edges: [] });
		sync();
		expect(seen).toHaveLength(1);
	});

	it("converges: random edits on two replicas, merged in any order, leave equal documents", () => {
		for (let seed = 1; seed <= 25; seed++) {
			const r = rng(seed);
			const { ca, cb, sync } = pair();
			ca.write({ nodes: [node("a"), node("b"), node("c")], edges: [] });
			sync();
			const edit = (c: typeof ca, who: string) => {
				const doc = c.read();
				const roll = r();
				if (roll < 0.35 && doc.nodes.length) {
					const i = Math.floor(r() * doc.nodes.length);
					const nodes = doc.nodes.slice();
					nodes[i] = { ...nodes[i], x: Math.round(r() * 500), y: Math.round(r() * 500) };
					c.write({ ...doc, nodes });
				} else if (roll < 0.6) {
					c.write({
						...doc,
						nodes: [...doc.nodes, node(`${who}${Math.floor(r() * 1e6)}`, Math.round(r() * 500), 0)],
					});
				} else if (roll < 0.8 && doc.nodes.length > 1) {
					const i = Math.floor(r() * doc.nodes.length);
					c.write({ ...doc, nodes: doc.nodes.filter((_, j) => j !== i) });
				} else if (doc.nodes.length > 1) {
					const [p, q] = [doc.nodes[0], doc.nodes[doc.nodes.length - 1]];
					c.write({
						...doc,
						edges: [
							...doc.edges.filter((e) => e.id !== `${who}e`),
							{ id: `${who}e`, fromNode: p.id, toNode: q.id },
						],
					});
				}
			};
			for (let round = 0; round < 6; round++) {
				for (let i = 0; i < 3; i++) {
					edit(ca, "a");
					edit(cb, "b");
				}
				if (round % 2 === 1) sync();
			}
			sync();
			expect(cb.read()).toEqual(ca.read());
		}
	});
});

describe("yCanvas history", () => {
	it("undo takes back the writer's last step, not the other side's edit that came after", () => {
		const { ca, cb, sync } = pair();
		ca.history.record(empty, "step-1");
		ca.write({ nodes: [node("a", 0, 0)], edges: [] });
		sync();
		ca.history.record(ca.read(), "step-2");
		ca.write({ nodes: [node("a", 40, 0)], edges: [] });
		cb.write({ nodes: [node("a", 0, 0), node("b")], edges: [] });
		sync();
		const undone = ca.history.undo(ca.read());
		expect(undone).toBeDefined();
		const after = ca.read();
		expect(after.nodes.map((n) => n.id).sort()).toEqual(["a", "b"]);
		expect(after.nodes.find((n) => n.id === "a")?.x).toBe(0);
	});

	it("steps with the same key in a row are one undo step, a new key starts another", () => {
		const y = yCanvas(new Y.Doc());
		let doc: CanvasDoc = { nodes: [node("a", 0, 0)], edges: [] };
		y.history.record(empty, "create");
		y.write(doc);
		for (const x of [10, 20, 30]) {
			y.history.record(doc, "drag");
			doc = { nodes: [node("a", x, 0)], edges: [] };
			y.write(doc);
		}
		y.history.undo(y.read());
		expect(y.read().nodes[0].x).toBe(0);
		expect(y.history.canUndo).toBe(true);
		y.history.undo(y.read());
		expect(y.read().nodes).toHaveLength(0);
		expect(y.history.canUndo).toBe(false);
		expect(y.history.undo(y.read())).toBeUndefined();
	});

	it("redo brings the step back", () => {
		const y = yCanvas(new Y.Doc());
		y.history.record(empty, "a");
		y.write({ nodes: [node("a")], edges: [] });
		y.history.undo(y.read());
		expect(y.read().nodes).toHaveLength(0);
		expect(y.history.canRedo).toBe(true);
		y.history.redo(y.read());
		expect(y.read().nodes).toHaveLength(1);
	});
});

describe("presence", () => {
	/** An Awareness for two clients that share their states, as the real provider does. */
	function awarenessPair() {
		const states = new Map<number, Record<string, unknown>>();
		const listeners = new Set<() => void>();
		const make = (clientID: number) => ({
			clientID,
			setLocalStateField(field: string, value: unknown) {
				states.set(clientID, { ...states.get(clientID), [field]: value });
				for (const f of listeners) f();
			},
			getStates: () => new Map(states),
			on: (_: "change", fn: () => void) => listeners.add(fn),
			off: (_: "change", fn: () => void) => listeners.delete(fn),
		});
		return { a: make(1), b: make(2) };
	}

	it("shows the other person's pointer, not your own, and clears it when they leave", () => {
		const { a, b } = awarenessPair();
		const mine = presence(a, { name: "Ana", color: "#ff0000" }, { interval: 0 });
		const theirs = presence(b, { name: "Bia", color: "#00ff00" }, { interval: 0 });
		const seen: RemoteCursor[][] = [];
		const stop = mine.observe((c) => seen.push(c));
		mine.publish({ x: 1, y: 1 });
		theirs.publish({ x: 40, y: 50 });
		expect(seen[seen.length - 1]).toEqual([{ id: 2, name: "Bia", color: "#00ff00", x: 40, y: 50 }]);
		theirs.publish(undefined);
		expect(seen[seen.length - 1]).toEqual([]);
		stop();
	});

	it("sends at most one position per interval, and always the leave", () => {
		const { a } = awarenessPair();
		let t = 0;
		let sent = 0;
		const counting = {
			...a,
			setLocalStateField: (f: string, v: unknown) => {
				sent++;
				a.setLocalStateField(f, v);
			},
		};
		const p = presence(counting, { name: "Ana", color: "#ff0000" }, { interval: 33, now: () => t });
		for (t = 0; t < 100; t += 5) p.publish({ x: t, y: 0 });
		// 0, 35 and 70 ms are sent; the ones between them are not.
		expect(sent).toBe(3);
		p.publish(undefined);
		expect(sent).toBe(4);
	});

	it("never trusts what another client sent: bad numbers are dropped, colors are plain or fall back", () => {
		const { a, b } = awarenessPair();
		const seen: RemoteCursor[][] = [];
		presence(a, { name: "Ana", color: "#ff0000" }).observe((c) => seen.push(c));
		b.setLocalStateField("ca-cursor", {
			name: "x".repeat(200),
			color: "red; background:url(//evil)",
			x: 5,
			y: 6,
		});
		b.setLocalStateField("ca-cursor", { name: "Eve", color: "#fff", x: Number.NaN, y: 1 });
		const last = seen[seen.length - 1];
		expect(last).toEqual([]);
		b.setLocalStateField("ca-cursor", {
			name: "x".repeat(200),
			color: "red; background:url(//evil)",
			x: 5,
			y: 6,
		});
		const [c] = seen[seen.length - 1];
		expect(c.name).toHaveLength(40);
		expect(c.color).toBe("var(--ca-brand-main)");
	});
});
