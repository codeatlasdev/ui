// The IndexedDB behind `localChatHistory`, loaded on first use: one database per key and person.
import { area } from "../state/storage.js";
import { foldText } from "../utils/search.js";
import { textOf } from "./reducer.js";
import { newId } from "./runtime/context.js";
import type { ChatSnapshot } from "./types.js";

interface Row {
	id: string;
	title: string;
	renamed?: boolean;
	preview: string;
	updatedAt: number;
	snapshot: ChatSnapshot;
}

const done = <T>(request: IDBRequest<T>) =>
	new Promise<T>((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});

const rowsOf = async (db: IDBDatabase) =>
	((await done(threads(db, "readonly").getAll())) as Row[]).sort(
		(a, b) => b.updatedAt - a.updatedAt
	);
const threads = (db: IDBDatabase, mode: IDBTransactionMode) =>
	db.transaction("threads", mode).objectStore("threads");

/** The stored conversations of `key`. Every operation says whose they are: `name`, the database it began with. */
export function openHistory(key: string, visitors: string, max: number) {
	const opened = new Map<string, Promise<IDBDatabase>>();
	let moving: Promise<void> = Promise.resolve();
	/** The threads this tab saved before anybody signed in; the page that signs them in may be the next one. */
	const mark = `ca-chat-asked:${key}`;
	const asked = (): string[] => JSON.parse(area("session")?.getItem(mark) ?? "[]");
	const setAsked = (ids: string[]) => {
		try {
			area("session")?.setItem(mark, JSON.stringify(ids));
		} catch {
			// Storage refused: the thread is saved, and stays the visitor's.
		}
	};

	function connect(name: string) {
		const request = indexedDB.open(name, 1);
		request.onupgradeneeded = () => request.result.createObjectStore("threads", { keyPath: "id" });
		return done(request);
	}
	/** The person who signs in takes along what they asked as a visitor, so the next visitor does not find it. */
	async function adopt(db: IDBDatabase) {
		const from = await open(visitors);
		for (const id of asked()) {
			const row = await get(from, id);
			// Not there yet: a save on its way, taken along next time.
			if (!row) continue;
			const theirs = await get(db, id);
			// Another conversation of the same id (one the app chose) keeps its place; an older copy of this one goes.
			if (theirs?.snapshot.messages[0]?.id !== row.snapshot.messages[0]?.id) {
				if (theirs) row.id = row.snapshot.threadId = newId();
				await done(threads(db, "readwrite").put(row));
			}
			await done(threads(from, "readwrite").delete(id));
			setAsked(asked().filter((other) => other !== id));
		}
	}
	function open(name: string): Promise<IDBDatabase> {
		let db = opened.get(name);
		if (db) return db;
		db = connect(name);
		opened.set(name, db);
		// A refused open (private window, full disk) is tried again next time.
		db.catch(() => opened.delete(name));
		return db;
	}
	async function of(name: string): Promise<IDBDatabase> {
		const db = await open(name);
		if (name !== visitors) await (moving = moving.then(() => adopt(db)).catch(() => {}));
		return db;
	}
	const get = async (db: IDBDatabase, id: string) =>
		(await done(threads(db, "readonly").get(id))) as Row | undefined;

	return {
		async list(name: string, query?: string) {
			const q = foldText(query?.trim() ?? "");
			return (await rowsOf(await of(name)))
				.filter((r) => !q || foldText(`${r.title} ${r.preview}`).includes(q))
				.map(({ id, title, preview, updatedAt }) => ({ id, title, preview, updatedAt }));
		},
		async load(name: string, id: string) {
			return (await get(await of(name), id))?.snapshot ?? null;
		},
		async save(name: string, snapshot: ChatSnapshot) {
			const id = snapshot.threadId;
			if (name === visitors && !asked().includes(id)) setAsked([...asked(), id]);
			const db = await of(name);
			// One transaction: a removal in between must not be undone.
			const store = threads(db, "readwrite");
			const old = (await done(store.get(id))) as Row | undefined;
			const questions = snapshot.messages.filter((m) => m.role === "user");
			const last = snapshot.messages.findLast((m) => m.role === "assistant" && m.content);
			const line = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 80);
			await done(
				store.put({
					id,
					title: old?.renamed ? old.title : line(textOf(questions[0])),
					renamed: old?.renamed,
					preview: line(textOf(last)),
					updatedAt: Date.now(),
					snapshot,
				} satisfies Row)
			);
			if (!old)
				for (const extra of (await rowsOf(db)).slice(max))
					await done(threads(db, "readwrite").delete(extra.id));
		},
		async rename(name: string, id: string, title: string) {
			const db = await of(name);
			const store = threads(db, "readwrite");
			const row = (await done(store.get(id))) as Row | undefined;
			if (row) await done(store.put({ ...row, title, renamed: true }));
		},
		async remove(name: string, id: string) {
			await done(threads(await of(name), "readwrite").delete(id));
		},
		async clear(name: string) {
			await done(threads(await of(name), "readwrite").clear());
		},
	};
}
