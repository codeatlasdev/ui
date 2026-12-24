// The headless runtime: one state per thread, one run per thread at a time. Events only ever reach the thread
// that started their run, so switching threads never mixes them.
import { onDestroy } from "svelte";
import { newId, type Thread } from "./runtime/context.js";
import { controller } from "./runtime/controller.js";
import { listenOnline } from "./runtime/online.js";
import { pendingOf, turnsFor } from "./runtime/pending.js";
import { load, refreshList } from "./runtime/persist.js";
import { followPerson } from "./runtime/person.js";
import { lastThread } from "./runtime/remember.js";
import { keepUnchanged } from "./runtime/stable.js";
import { createRuntime } from "./runtime/state.svelte.js";
import { repeatable } from "./runtime/versions.js";
import type { AgentChatController, AgentChatOptions } from "./types.js";

export function createAgentChat(options: AgentChatOptions): AgentChatController {
	const rt = createRuntime(options);
	const known = options.threadId ?? lastThread(rt);
	const first = rt.blank(known ?? newId());
	rt.ui.activeId = first.id;
	const active = () => rt.threads.get(rt.ui.activeId) as Thread;
	const stable = keepUnchanged();
	const turns = $derived(stable(turnsFor(rt, active())));
	const again = $derived(repeatable(rt, active()));
	const pending = $derived(pendingOf(rt, active()));
	const chat = controller(rt, {
		turns: () => turns,
		pending: () => pending,
		repeatable: () => again,
	});
	chat.destroy = followPerson(rt, chat.destroy, listenOnline(rt, chat.destroy));
	try {
		onDestroy(chat.destroy);
	} catch {
		// Created outside a component: it lives until `destroy()`.
	}
	if (typeof window !== "undefined") {
		void refreshList(rt);
		if (known) void load(rt, first);
	}
	return chat;
}
