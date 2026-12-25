// A chat belongs to the person signed in when it was made. When another one is, or nobody, it starts empty.
import { sessionListeners, signedIn } from "../../state/storage.js";
import { activeThread, newId, type Runtime, type Thread } from "./context.js";
import { refreshList } from "./persist.js";
import { flush } from "./queue.js";
import { lastThread } from "./remember.js";

/** Ends what runs in a thread and what is timed for it. */
export function cut(rt: Runtime, id: string) {
	clearTimeout(rt.timers.get(id));
	rt.controllers.get(id)?.abort();
	rt.controllers.delete(id);
}
const cutAll = (rt: Runtime) => rt.threads.forEach((_, id) => cut(rt, id));

/** The open thread, of a chat emptied first when somebody else is signed in by now. */
export function sync(rt: Runtime): Thread {
	const user = signedIn();
	const { owner } = rt;
	if (user !== owner) {
		rt.owner = user;
		// What a visitor asked before signing in is theirs.
		// With an id the app chose, theirs may already have a conversation of that id.
		if (owner ?? (rt.options.threadId && rt.options.history)) {
			cutAll(rt);
			for (const kept of [rt.threads, rt.dangling, rt.dismissed]) kept.clear();
			Object.assign(rt.ui, {
				activeId: rt.blank(newId()).id,
				attached: [],
				list: [],
				artifact: null,
			});
		}
		// Forgets what the page remembered of a visitor.
		lastThread(rt);
		void refreshList(rt);
	}
	return activeThread(rt);
}

/** Whether `t` is still a thread of this chat. Asks who is signed in: another tab may have changed it a moment ago. */
export function belongs(rt: Runtime, t: Thread): boolean {
	sync(rt);
	return rt.threads.get(t.id) === t;
}

/** Follows the page: who is signed in, in this tab and the others, and the network coming back. Returns `destroy`. */
export function followPage(rt: Runtime): () => void {
	const stop = new AbortController();
	const person = () => void sync(rt);
	if (typeof window !== "undefined") {
		sessionListeners.add(person);
		// `storage`: another tab. `pageshow`: a page the back button brings back was told nothing while it was away.
		// A touch or a key comes before what it presses: nothing on the last person's screen is acted on.
		for (const e of ["storage", "pageshow", "pointerdown", "keydown"])
			addEventListener(e, person, { capture: true, signal: stop.signal });
		addEventListener("online", () => flush(rt), stop);
	}
	return () => {
		sessionListeners.delete(person);
		stop.abort();
		cutAll(rt);
	};
}
