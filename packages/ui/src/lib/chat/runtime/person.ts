// A chat belongs to the person signed in when it was made. When another one is, or nobody, it starts empty.
import { sessionListeners, signedIn } from "../../state/storage.js";
import { newId, type Runtime } from "./context.js";
import { refreshList } from "./persist.js";

/** Follows `startSession` and `endSession`; returns a `destroy` that stops following. `cut` ends what is running. */
export function followPerson(rt: Runtime, cut: () => void, destroy: () => void): () => void {
	if (typeof window === "undefined") return destroy;
	let owner = signedIn();
	const change = (next: string | null) => {
		const user = next ?? undefined;
		if (user === owner) return;
		const visitor = owner === undefined;
		owner = user;
		// What a visitor asked before signing in is theirs.
		if (!visitor) {
			cut();
			rt.threads.clear();
			for (const kept of [rt.dangling, rt.autoRetried, rt.dismissed]) kept.clear();
			rt.ui.activeId = rt.blank(newId()).id;
			Object.assign(rt.ui, { attached: [], artifact: null, list: [] });
		}
		void refreshList(rt);
	};
	sessionListeners.add(change);
	return () => {
		sessionListeners.delete(change);
		destroy();
	};
}
