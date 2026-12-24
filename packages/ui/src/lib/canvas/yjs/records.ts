// How a list of canvas records is written into a Y.Map without touching what did not change.
import * as Y from "yjs";

export type Rec = Record<string, unknown> & { id: string };
export type Records = Y.Map<Y.Map<unknown>>;

/** Draw order: the order records were created in. Concurrent creates tie-break on id, so every replica agrees. */
export const Z = "z";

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
export function write(map: Records, list: readonly Rec[], unread: ReadonlySet<string>): void {
	const ids = new Set(list.map((r) => r.id));
	// A record `read` left out was never in the caller's document: it is not a deletion.
	for (const id of [...map.keys()]) if (!ids.has(id) && !unread.has(id)) map.delete(id);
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
