// Conversations kept in IndexedDB, one database per `key` and signed-in person (`startSession`). Without sessions, put
// the user id in `key` and `clear()` on sign out.
import { personKey } from "../state/storage.js";
import type { ChatHistory, ChatSnapshot } from "./types.js";

export interface LocalChatHistory extends ChatHistory {
	save(snapshot: ChatSnapshot): Promise<void>;
	rename(threadId: string, title: string): Promise<void>;
	remove(threadId: string): Promise<void>;
	/** Deletes every conversation of this key and the person signed in: call it before `endSession()`. */
	clear(): Promise<void>;
}

type Store = ReturnType<typeof import("./history-store.js").openHistory>;

export function localChatHistory(key: string, { max = 100 } = {}): LocalChatHistory {
	const visitors = `ca-chat:${key}`;
	let store: Promise<Store> | undefined;
	/** Who is signed in is asked before anything is awaited: the end of an operation could be another person's. */
	const as = async <T>(run: (store: Store, name: string) => Promise<T>) => {
		const name = personKey(visitors);
		store ??= import("./history-store.js").then((m) => m.openHistory(key, visitors, max));
		return run(await store, name);
	};
	return {
		key,
		list: (query) => as((s, name) => s.list(name, query)),
		load: (id) => as((s, name) => s.load(name, id)),
		save: (snapshot) => as((s, name) => s.save(name, snapshot)),
		rename: (id, title) => as((s, name) => s.rename(name, id, title)),
		remove: (id) => as((s, name) => s.remove(name, id)),
		clear: () => as((s, name) => s.clear(name)),
	};
}
