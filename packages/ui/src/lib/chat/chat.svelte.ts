// The headless runtime: one state per thread, one run per thread at a time. Events only ever reach the thread
// that started their run, so switching threads never mixes them. This file holds the reactive state.
import { onDestroy, untrack } from "svelte";
import { SvelteMap, SvelteSet } from "svelte/reactivity";
import { newId, type Runtime, type Thread } from "./runtime/context.js";
import { controller } from "./runtime/controller.js";
import { pendingOf, turnsFor } from "./runtime/pending.js";
import { load, refreshList } from "./runtime/persist.js";
import type { AgentChatController, AgentChatOptions, ContextItem } from "./types.js";

function createRuntime(options: AgentChatOptions): Runtime {
	const ui = $state<Runtime["ui"]>({ activeId: "", attached: [], list: [], artifact: null });
	const rt: Runtime = {
		options,
		tools: new Map((options.tools ?? []).map((t) => [t.name, t])),
		threads: new SvelteMap<string, Thread>(),
		controllers: new Map(),
		timers: new Map(),
		dangling: new Map(),
		autoRetried: new Set(),
		dismissed: new SvelteSet<string>(),
		contexts: new SvelteSet(),
		ui,
		blank(id) {
			const thread = $state<Thread>({
				id,
				messages: [],
				state: untrack(() => structuredClone(options.initialState ?? {})),
				runs: [],
				interrupts: [],
				queued: [],
				decisions: {},
				versions: {},
				ratings: {},
				undoable: [],
				busy: false,
				loading: false,
				loaded: false,
				historyError: null,
			});
			rt.threads.set(id, thread);
			return thread;
		},
		contextItems: (): ContextItem[] => items,
	};
	const items = $derived.by(() => {
		const page = [...rt.contexts].flatMap((get) => get() ?? []);
		return [...page.filter((i) => !rt.dismissed.has(i.id)), ...ui.attached];
	});
	return rt;
}

export function createAgentChat(options: AgentChatOptions): AgentChatController {
	const rt = createRuntime(options);
	const first = rt.blank(options.threadId ?? newId());
	rt.ui.activeId = first.id;
	const active = () => rt.threads.get(rt.ui.activeId) as Thread;
	const turns = $derived(turnsFor(rt, active()));
	const pending = $derived(pendingOf(rt, active()));
	const chat = controller(rt, { turns: () => turns, pending: () => pending });
	try {
		onDestroy(chat.destroy);
	} catch {
		// Created outside a component: it lives until `destroy()`.
	}
	if (typeof window !== "undefined") {
		void refreshList(rt);
		if (options.threadId) void load(rt, first);
	}
	return chat;
}
