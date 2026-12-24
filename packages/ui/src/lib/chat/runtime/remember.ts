// The open thread of a named history, so a reload comes back to it.
import { personKey } from "../../state/storage.js";
import type { Runtime, Thread } from "./context.js";

function store(rt: Runtime, write: (key: string) => void) {
	const key = rt.options.history?.key;
	if (!key || typeof localStorage === "undefined") return;
	try {
		write(personKey(`ca-chat-last:${key}`));
	} catch {
		// Storage refused: a reload opens a new conversation.
	}
}

export function lastThread(rt: Runtime): string | undefined {
	let id: string | undefined;
	store(rt, (key) => (id = localStorage.getItem(key) ?? undefined));
	return id;
}

export const remember = (rt: Runtime, t: Thread) =>
	store(rt, (key) => t.id === rt.ui.activeId && localStorage.setItem(key, t.id));

export const forget = (rt: Runtime) => store(rt, (key) => localStorage.removeItem(key));
