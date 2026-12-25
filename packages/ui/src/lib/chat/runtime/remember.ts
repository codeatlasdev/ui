// The open thread of a named history, so a reload comes back to it.
import { personKey } from "../../state/storage.js";
import type { Runtime, Thread } from "./context.js";

function store(rt: Runtime, write: (key: string) => void) {
	const key = rt.options.history?.key;
	if (!key) return;
	try {
		const visitors = `ca-chat-last:${key}`;
		const mine = personKey(visitors);
		// What the page remembered of a visitor is not shown to the next one.
		if (mine !== visitors) localStorage.removeItem(visitors);
		write(mine);
	} catch {
		// No storage, or refused: a reload opens a new conversation.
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
