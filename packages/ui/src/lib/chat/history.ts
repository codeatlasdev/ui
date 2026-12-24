// Conversations kept in IndexedDB. `key` separates apps and users: put the user id in it and `clear()` on sign out.
import { foldText } from "../utils/search.js";
import { textOf } from "./reducer.js";
import type { ChatHistory, ChatSnapshot } from "./types.js";

interface Row {
	id: string;
	title: string;
	renamed?: boolean;
	preview: string;
	updatedAt: number;
	snapshot: ChatSnapshot;
}

export interface LocalChatHistory extends ChatHistory {
	save(snapshot: ChatSnapshot): Promise<void>;
	rename(threadId: string, title: string): Promise<void>;
	remove(threadId: string): Promise<void>;
	/** Deletes every conversation of this key. */
	clear(): Promise<void>;
}

const done = <T>(request: IDBRequest<T>) =>
	new Promise<T>((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});

export function localChatHistory(key: string, { max = 100 } = {}): LocalChatHistory {
	let database: Promise<IDBDatabase> | undefined;
	const store = async (mode: IDBTransactionMode) => {
		if (!database) {
			const request = indexedDB.open(`ca-chat:${key}`, 1);
			request.onupgradeneeded = () =>
				request.result.createObjectStore("threads", { keyPath: "id" });
			database = done(request);
			// A refused open (private window, full disk) is tried again next time.
			database.catch(() => (database = undefined));
		}
		return (await database).transaction("threads", mode).objectStore("threads");
	};
	const rows = async () => {
		const all = (await done((await store("readonly")).getAll())) as Row[];
		return all.sort((a, b) => b.updatedAt - a.updatedAt);
	};
	const get = async (id: string) =>
		(await done((await store("readonly")).get(id))) as Row | undefined;

	return {
		key,
		async list(query) {
			const q = foldText(query?.trim() ?? "");
			return (await rows())
				.filter((r) => !q || foldText(`${r.title} ${r.preview}`).includes(q))
				.map(({ id, title, preview, updatedAt }) => ({ id, title, preview, updatedAt }));
		},
		async load(id) {
			return (await get(id))?.snapshot ?? null;
		},
		async save(snapshot) {
			const old = await get(snapshot.threadId);
			const questions = snapshot.messages.filter((m) => m.role === "user");
			const last = snapshot.messages.findLast((m) => m.role === "assistant" && m.content);
			const line = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 80);
			await done(
				(await store("readwrite")).put({
					id: snapshot.threadId,
					title: old?.renamed ? old.title : line(textOf(questions[0])),
					renamed: old?.renamed,
					preview: line(textOf(last)),
					updatedAt: Date.now(),
					snapshot,
				} satisfies Row)
			);
			if (!old) for (const extra of (await rows()).slice(max)) await this.remove?.(extra.id);
		},
		async rename(id, title) {
			const row = await get(id);
			if (row) await done((await store("readwrite")).put({ ...row, title, renamed: true }));
		},
		async remove(id) {
			await done((await store("readwrite")).delete(id));
		},
		async clear() {
			await done((await store("readwrite")).clear());
		},
	};
}
