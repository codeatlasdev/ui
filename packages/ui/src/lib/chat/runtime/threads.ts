// The part of the controller that moves between conversations.
import type { AgentChatController, ChatSnapshot } from "../types.js";
import { activeThread, newId, plain, type Runtime } from "./context.js";
import { turnsFor } from "./pending.js";
import { load, refreshList, settleRestored } from "./persist.js";
import { forget, remember } from "./remember.js";
import { sendTo, stopThread } from "./send.js";

type Methods =
	| "ask"
	| "turnsOf"
	| "stopThread"
	| "newThread"
	| "openThread"
	| "loadEarlier"
	| "renameThread"
	| "removeThread"
	| "restore";

export function threadMethods(rt: Runtime): Pick<AgentChatController, Methods> {
	const fresh = () => {
		const t = rt.blank(newId());
		t.loaded = true;
		return t;
	};
	return {
		ask(input) {
			const t = fresh();
			sendTo(rt, t, input);
			return t.id;
		},
		turnsOf(id) {
			const t = rt.threads.get(id);
			return t ? turnsFor(rt, t) : [];
		},
		stopThread(id) {
			const t = rt.threads.get(id);
			if (t) stopThread(rt, t);
		},
		newThread() {
			rt.ui.artifact = null;
			const t = activeThread(rt);
			if (!t.messages.length && !t.busy) return;
			rt.ui.activeId = fresh().id;
			forget(rt);
		},
		async openThread(id) {
			rt.ui.artifact = null;
			const t = rt.threads.get(id) ?? rt.blank(id);
			rt.ui.activeId = id;
			remember(rt, t);
			if (!t.loaded && !t.loading) await load(rt, t);
		},
		async loadEarlier() {
			const t = activeThread(rt);
			if (t.before !== undefined && !t.loading) await load(rt, t, t.before);
		},
		async renameThread(id, title) {
			await rt.options.history?.rename?.(id, title);
			await refreshList(rt);
		},
		async removeThread(id) {
			const t = rt.threads.get(id);
			// Aborted, not stopped: stopping saves, and the save could land after the removal.
			rt.controllers.get(id)?.abort();
			rt.controllers.delete(id);
			clearTimeout(rt.timers.get(t?.id ?? id));
			await rt.options.history?.remove?.(id);
			if (id === rt.ui.activeId) {
				rt.ui.activeId = fresh().id;
				forget(rt);
			}
			rt.threads.delete(id);
			await refreshList(rt);
		},
		restore(snapshot: ChatSnapshot) {
			const t = rt.blank(snapshot.threadId);
			Object.assign(t, plain(snapshot), { loaded: true });
			settleRestored(rt, t);
			rt.ui.activeId = t.id;
		},
	};
}
