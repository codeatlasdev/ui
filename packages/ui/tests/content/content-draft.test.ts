import { describe, expect, test } from "bun:test";
import type { Block } from "../../src/lib/content/blocks.js";
import { BlockConflictError, createBlockDraft } from "../../src/lib/content/draft.js";

// #1189: a draft kept on the device, scoped to a user and a document; a version conflict never overwrites.
const memory = () => {
	const m = new Map<string, string>();
	return {
		getItem: (k: string) => m.get(k) ?? null,
		setItem: (k: string, v: string) => void m.set(k, v),
		removeItem: (k: string) => void m.delete(k),
		m,
	};
};
const doc: Block[] = [{ id: "a", type: "paragraph", text: "hi" }];

describe("createBlockDraft (#1189)", () => {
	test("saves and loads blocks with the base version and the time", () => {
		const storage = memory();
		const d = createBlockDraft({ scope: ["u1", "post-9"], storage, now: () => 1234 });
		expect(d.load()).toBeUndefined();
		expect(d.save(doc, 7)).toBe(true);
		expect(d.load()).toEqual({ blocks: doc, base: 7, savedAt: 1234 });
		d.clear();
		expect(d.load()).toBeUndefined();
	});

	test("two users and two documents never share a draft", () => {
		const storage = memory();
		const a = createBlockDraft({ scope: ["u1", "p1"], storage });
		const b = createBlockDraft({ scope: ["u2", "p1"], storage });
		const c = createBlockDraft({ scope: ["u1", "p2"], storage });
		a.save(doc);
		expect(b.load()).toBeUndefined();
		expect(c.load()).toBeUndefined();
		expect(new Set([a.key, b.key, c.key]).size).toBe(3);
	});

	test("a scope with an empty part is refused", () => {
		expect(() => createBlockDraft({ scope: ["", "p1"], storage: memory() })).toThrow();
		expect(() => createBlockDraft({ scope: [], storage: memory() })).toThrow();
	});

	test("stored garbage is no draft, and a full storage reports false instead of throwing", () => {
		const storage = memory();
		const d = createBlockDraft({ scope: ["u", "p"], storage });
		storage.m.set(d.key, "{not json");
		expect(d.load()).toBeUndefined();
		storage.m.set(d.key, JSON.stringify({ blocks: [{ nope: 1 }], savedAt: 1 }));
		expect(d.load()).toBeUndefined();
		const full = createBlockDraft({
			scope: ["u", "p"],
			storage: {
				...storage,
				setItem: () => {
					throw new Error("quota");
				},
			},
		});
		expect(full.save(doc)).toBe(false);
	});

	test("BlockConflictError carries the version the server holds", () => {
		const e = new BlockConflictError("conflict", 12);
		expect(e).toBeInstanceOf(Error);
		expect(e.serverVersion).toBe(12);
	});
});
