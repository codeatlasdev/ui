// `localChatHistory`: whose conversations are read and written while people come and go on one device.
import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { endSession, startSession } from "../state/index.js";
import { createAgentChat } from "./chat.svelte.js";
import { until } from "./helpers.test.svelte.js";
import { localChatHistory } from "./history.js";
import { mockAgent, say } from "./testing/index.js";
import type { ChatSnapshot } from "./types.js";

/** The little of IndexedDB the history uses, answering in a later task like the real one. */
function fakeIndexedDB() {
	const stores = new Map<string, Map<string, { id: string }>>();
	const answer = <T>(run: () => T) => {
		const request = {} as Record<string, unknown>;
		setTimeout(() => {
			request.result = run();
			(request.onupgradeneeded as (() => void) | undefined)?.();
			(request.onsuccess as () => void)();
		});
		return request;
	};
	const open = (name: string) =>
		answer(() => {
			const rows = stores.get(name) ?? new Map<string, { id: string }>();
			stores.set(name, rows);
			const store = {
				getAll: () => answer(() => structuredClone([...rows.values()])),
				get: (id: string) => answer(() => structuredClone(rows.get(id))),
				put: (row: { id: string }) => answer(() => void rows.set(row.id, structuredClone(row))),
				delete: (id: string) => answer(() => void rows.delete(id)),
				clear: () => answer(() => rows.clear()),
			};
			return { createObjectStore() {}, transaction: () => ({ objectStore: () => store }) };
		});
	return { open };
}
const real = globalThis.indexedDB;
beforeEach(() => void Object.assign(globalThis, { indexedDB: fakeIndexedDB() }));
afterEach(() => {
	Object.assign(globalThis, { indexedDB: real });
	endSession();
	sessionStorage.clear();
});

const thread = (threadId: string, content = threadId): ChatSnapshot => ({
	threadId,
	messages: [{ id: "m", role: "user", content }],
	state: {},
	runs: [],
	interrupts: [],
});
const ids = async (h = localChatHistory("k")) => (await h.list()).map((t) => t.id).sort();

describe("localChatHistory and the signed-in person", () => {
	it("keeps each person's threads to them", async () => {
		const h = localChatHistory("k");
		startSession("ana");
		await h.save(thread("a"));
		startSession("bia");
		expect([await ids(h), await h.load("a", { signal: new AbortController().signal })]).toEqual([
			[],
			null,
		]);
		startSession("ana");
		expect(await ids(h)).toEqual(["a"]);
	});

	it("ends a save where it began when the person changes meanwhile", async () => {
		const h = localChatHistory("k");
		startSession("ana");
		const saving = h.save(thread("a"));
		const renaming = h.rename("a", "Ana's debt");
		startSession("bia");
		await Promise.all([saving, renaming]);
		expect(await ids(h)).toEqual([]);
		startSession("ana");
		expect(await ids(h)).toEqual(["a"]);
	});

	it("moves a visitor's threads to the person who signs in, on the next page too", async () => {
		await localChatHistory("k").save(thread("q"));
		startSession("ana");
		expect(await ids()).toEqual(["q"]);
		endSession();
		expect(await ids()).toEqual([]);
	});

	it("moves a visitor's save that was still on its way", async () => {
		const h = localChatHistory("k");
		const saving = h.save(thread("q"));
		startSession("ana");
		await Promise.all([saving, h.list()]);
		expect(await ids(h)).toEqual(["q"]);
		endSession();
		expect(await ids(h)).toEqual([]);
	});

	it("does not give or delete what another tab's visitor asked", async () => {
		await localChatHistory("k").save(thread("other"));
		sessionStorage.clear();
		startSession("ana");
		expect(await ids()).toEqual([]);
		endSession();
		expect(await ids()).toEqual(["other"]);
	});

	it("clears only the person who asks for it", async () => {
		const h = localChatHistory("k");
		startSession("ana");
		await h.save(thread("a"));
		startSession("bia");
		await h.save(thread("b"));
		const clearing = h.clear();
		endSession();
		await clearing;
		startSession("bia");
		expect(await ids(h)).toEqual([]);
		startSession("ana");
		expect(await ids(h)).toEqual(["a"]);
	});

	it("keeps both conversations when a visitor used the id of one of theirs", async () => {
		const h = localChatHistory("k");
		const conversation = (id: string): ChatSnapshot => ({
			...thread("main"),
			messages: [{ id, role: "user", content: id }],
		});
		startSession("ana");
		await h.save(conversation("old"));
		endSession();
		await h.save(conversation("visitor"));
		startSession("ana");
		const list = await h.list();
		expect(list.map((t) => t.title).sort()).toEqual(["old", "visitor"]);
		const { signal } = new AbortController();
		expect((await h.load("main", { signal }))?.messages?.[0]?.id).toBe("old");
	});

	it("opens the person's own thread of the app's id after a visitor used it", async () => {
		startSession("ana");
		const h = localChatHistory("k");
		await h.save(thread("main", "old"));
		endSession();
		const chat = createAgentChat({
			agent: mockAgent({ "*": [say("ok")] }),
			threadId: "main",
			history: h,
		});
		chat.send("visitor");
		await until(() => chat.status === "ready" && chat.turns.length === 1);
		startSession("ana");
		await until(() => chat.turns[0]?.question?.content === "old");
		chat.send("next");
		await until(() => chat.status === "ready" && chat.turns.length === 2);
		await until(() => chat.threads.length === 2);
		expect([chat.threadId, chat.threads.map((t) => t.title).sort()]).toEqual([
			"main",
			["old", "visitor"],
		]);
		chat.destroy();
	});
});
