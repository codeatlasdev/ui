// The Undo offers of a turn, while their time lasts. Call at component init.
import type { AgentChatController, ToolTurnPart } from "../types.js";

export function useUndo(chat: () => AgentChatController, calls: () => ToolTurnPart[]) {
	let now = $state(Date.now());
	const outcome = $state<Record<string, "done" | "failed">>({});
	const open = (id: string) => (chat().canUndo(id) ?? 0) > now;
	const any = $derived(calls().some((c) => open(c.id)));
	$effect(() => {
		if (!any) return;
		const timer = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(timer);
	});
	return {
		outcome,
		open,
		async run(id: string) {
			try {
				await chat().undo(id);
				outcome[id] = "done";
			} catch {
				outcome[id] = "failed";
			}
		},
	};
}
