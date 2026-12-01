// ─── @codeatlasdev/ui/canvas/yjs ──────────────────────────────────────────────
// A canvas document shared through Yjs. Each node and edge is a Y.Map of its properties, so two people editing
// different properties of one node (one moves it, one renames it) both win: last writer per property, like Figma.
// `yjs` is the app's optional peer. Presence (cursors) is Yjs Awareness, which the app already owns.

import * as Y from "yjs";
import { History } from "../core/history.js";
import type { CanvasDoc } from "../core/types.js";

type Rec = Record<string, unknown> & { id: string };
type Records = Y.Map<Y.Map<unknown>>;

/** Draw order: the order records were created in. Concurrent creates tie-break on id, so every replica agrees. */
const Z = "z";

function same(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	const ka = Object.keys(a);
	const kb = Object.keys(b);
	return (
		ka.length === kb.length &&
		ka.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
	);
}

/** Makes `map` hold exactly `list`: deletes what is gone, writes only the properties that differ, appends new records. */
function write(map: Records, list: readonly Rec[]): void {
	const ids = new Set(list.map((r) => r.id));
	for (const id of [...map.keys()]) if (!ids.has(id)) map.delete(id);
	let top = 0;
	for (const rec of map.values()) top = Math.max(top, (rec.get(Z) as number | undefined) ?? 0);
	for (const item of list) {
		let rec = map.get(item.id);
		if (!rec) {
			rec = new Y.Map<unknown>();
			map.set(item.id, rec);
			rec.set(Z, ++top);
		}
		for (const [key, value] of Object.entries(item)) {
			if (key === "id" || value === undefined) continue;
			if (!same(rec.get(key), value)) rec.set(key, value);
		}
		for (const key of [...rec.keys()])
			if (key !== Z && (item[key] === undefined || !(key in item))) rec.delete(key);
	}
}

/** The undo history of a shared board: the Yjs undo manager behind the `History` the canvas takes, so it undoes this writer's steps only. */
class SharedHistory extends History<CanvasDoc> {
	#um: Y.UndoManager;
	#read: () => CanvasDoc;
	#last: string | undefined;

	constructor(um: Y.UndoManager, read: () => CanvasDoc, onchange?: () => void) {
		super(1, onchange);
		this.#um = um;
		this.#read = read;
		if (onchange)
			for (const event of ["stack-item-added", "stack-item-popped"] as const)
				um.on(event, onchange);
	}

	override get canUndo() {
		return this.#um.canUndo();
	}
	override get canRedo() {
		return this.#um.canRedo();
	}

	/** Called before the change it names, as the canvas does: a step with the same key as the one before it joins it. */
	override record(_prev: CanvasDoc, key?: string): void {
		if (key === undefined || key !== this.#last) this.#um.stopCapturing();
		this.#last = key;
	}
	override undo(_current: CanvasDoc): CanvasDoc | undefined {
		this.#last = undefined;
		this.#um.stopCapturing();
		return this.#um.undo() ? this.#read() : undefined;
	}
	override redo(_current: CanvasDoc): CanvasDoc | undefined {
		this.#last = undefined;
		this.#um.stopCapturing();
		return this.#um.redo() ? this.#read() : undefined;
	}
	override clear(): void {
		this.#um.clear();
		this.#last = undefined;
	}
}

export interface YCanvas {
	/** The shared document now. Records that did not change keep their object, so a render sees only what is new. */
	read(): CanvasDoc;
	/** Makes the shared document equal to `doc` in one transaction; writing what is already there does nothing. */
	write(doc: CanvasDoc): void;
	/** Calls `fn` with the new document when another replica (or an undo) changes it; never for this writer's own `write`. Returns the stop function. */
	observe(fn: (doc: CanvasDoc) => void): () => void;
	/** Give it to `<Canvas history>`: undo and redo act on this writer's own steps, never on another person's edit. */
	history: History<CanvasDoc>;
	destroy(): void;
}

/**
 * Binds a canvas document to a `Y.Doc`. `name` keeps several boards in one doc apart.
 * ```svelte
 * const shared = yCanvas(ydoc);
 * let doc = $state.raw(shared.read());
 * $effect(() => shared.observe((d) => (doc = d)));
 * <Canvas bind:doc history={shared.history} onchange={(d) => shared.write(d)} />
 * ```
 */
export function yCanvas(ydoc: Y.Doc, name = "canvas", onhistory?: () => void): YCanvas {
	const nodes = ydoc.getMap(`${name}:nodes`) as Records;
	const edges = ydoc.getMap(`${name}:edges`) as Records;
	/** Origin of this writer's transactions: tells its own changes from everyone else's. */
	const origin = {};

	const cache = new Map<string, Rec>();
	const dirty = new Set<string>();
	let last: CanvasDoc | undefined;

	/** A change marks the records it touched (`n:id`, `e:id`) so `read` rebuilds those and reuses the rest. */
	const touch = (events: Y.YEvent<Y.AbstractType<unknown>>[], root: Records, prefix: string) => {
		last = undefined;
		for (const e of events) {
			if (e.target === root) for (const id of e.keys.keys()) dirty.add(`${prefix}${id}`);
			else dirty.add(`${prefix}${e.path[0]}`);
		}
	};
	nodes.observeDeep((events) => touch(events, nodes, "n:"));
	edges.observeDeep((events) => touch(events, edges, "e:"));

	const snapshot = (map: Records, prefix: string): Rec[] => {
		const rows = [...map.entries()].map(([id, rec]) => ({
			id,
			z: (rec.get(Z) as number) ?? 0,
			rec,
		}));
		rows.sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : 1));
		return rows.map(({ id, rec }) => {
			const key = `${prefix}${id}`;
			const hit = cache.get(key);
			if (hit && !dirty.has(key)) return hit;
			const out: Rec = { id };
			for (const [k, v] of rec.entries()) if (k !== Z) out[k] = v;
			cache.set(key, out);
			return out;
		});
	};

	const read = (): CanvasDoc => {
		if (last) return last;
		const doc = {
			nodes: snapshot(nodes, "n:"),
			edges: snapshot(edges, "e:"),
		} as unknown as CanvasDoc;
		dirty.clear();
		last = doc;
		return doc;
	};

	const um = new Y.UndoManager([nodes, edges], {
		trackedOrigins: new Set([origin]),
		captureTimeout: Number.MAX_SAFE_INTEGER,
	});

	return {
		read,
		write(doc) {
			ydoc.transact(() => {
				write(nodes, doc.nodes as Rec[]);
				write(edges, doc.edges as Rec[]);
			}, origin);
		},
		observe(fn) {
			const handler = (tr: Y.Transaction) => {
				if (tr.origin === origin) return;
				const changed = tr.changedParentTypes as Map<unknown, unknown>;
				if (changed.has(nodes) || changed.has(edges)) fn(read());
			};
			ydoc.on("afterTransaction", handler);
			return () => ydoc.off("afterTransaction", handler);
		},
		history: new SharedHistory(um, read, onhistory),
		destroy() {
			um.destroy();
		},
	};
}

export type { AwarenessLike, RemoteCursor } from "./presence.js";
export { presence } from "./presence.js";
export { default as RemoteCursors } from "./RemoteCursors.svelte";
