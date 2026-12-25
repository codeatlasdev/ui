// The headless runtime: one state per thread, one run per thread at a time. Events only ever reach the thread
// that started their run, so switching threads never mixes them.
import { onDestroy } from "svelte";
import { activeThread } from "./runtime/context.js";
import { controller } from "./runtime/controller.js";
import { pendingOf, turnsFor } from "./runtime/pending.js";
import { refreshList } from "./runtime/persist.js";
import { openFirst } from "./runtime/person.js";
import { lastThread } from "./runtime/remember.js";
import { keepUnchanged } from "./runtime/stable.js";
import { createRuntime } from "./runtime/state.svelte.js";
import { repeatable } from "./runtime/versions.js";
import type { AgentChatController, AgentChatOptions } from "./types.js";

export function createAgentChat(options: AgentChatOptions): AgentChatController {
	const rt = createRuntime(options);
	openFirst(rt, options.threadId ?? lastThread(rt));
	const stable = keepUnchanged();
	const turns = $derived(stable(turnsFor(rt, activeThread(rt))));
	const again = $derived(repeatable(rt, activeThread(rt)));
	const pending = $derived(pendingOf(rt, activeThread(rt)));
	const chat = controller(rt, {
		turns: () => turns,
		pending: () => pending,
		repeatable: () => again,
	});
	try {
		onDestroy(chat.destroy);
	} catch {
		// Created outside a component: it lives until `destroy()`.
	}
	if (typeof window !== "undefined") void refreshList(rt);
	return chat;
}
