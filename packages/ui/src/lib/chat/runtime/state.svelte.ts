// The reactive state of the runtime: one object per thread.
import { untrack } from "svelte";
import { SvelteMap, SvelteSet } from "svelte/reactivity";
import { signedIn } from "../../state/storage.js";
import type { AgentChatOptions, ContextItem } from "../types.js";
import type { Runtime, Thread } from "./context.js";

export function createRuntime(options: AgentChatOptions): Runtime {
	const ui = $state<Runtime["ui"]>({ activeId: "", attached: [], list: [], artifact: null });
	const rt: Runtime = {
		options,
		owner: signedIn(),
		first: options.threadId,
		tools: new Map((options.tools ?? []).map((t) => [t.name, t])),
		threads: new SvelteMap<string, Thread>(),
		controllers: new Map(),
		timers: new Map(),
		dangling: new Map(),
		autoRetried: new Map(),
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
				files: {},
				uploading: null,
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
		const pinned = new Set(ui.attached.map((i) => i.value));
		const shown = page.filter((i) => !rt.dismissed.has(i.id) && !pinned.has(i.value));
		return [...shown.map((i) => ({ ...i, page: true })), ...ui.attached];
	});
	return rt;
}
