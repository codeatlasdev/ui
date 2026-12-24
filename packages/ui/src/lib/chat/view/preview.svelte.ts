// What approving would change, asked of the tool again after each edit. Call at component init.
import { untrack } from "svelte";
import type { AgentChatController, ApprovalRequest, PendingDecision } from "../types.js";

export function usePreview(
	chat: () => AgentChatController,
	request: () => PendingDecision,
	input: () => unknown
) {
	let changes = $state.raw<ApprovalRequest["changes"]>();
	let status = $state<"ready" | "loading" | "failed">("ready");
	const tool = $derived.by(() => {
		const call = chat()
			.messages.flatMap((m) => m.toolCalls ?? [])
			.find((c) => c.id === request().toolCallId);
		return chat().options.tools?.find((t) => t.name === call?.function.name);
	});
	let asked = false;
	$effect(() => {
		const value = input();
		const preview = tool?.preview;
		if (!preview) return;
		const controller = new AbortController();
		status = "loading";
		// Typing does not ask at every key.
		const ask = async () => {
			try {
				const next = await untrack(() => preview(value, { signal: controller.signal }));
				if (controller.signal.aborted) return;
				changes = next;
				status = "ready";
			} catch {
				if (!controller.signal.aborted) status = "failed";
			}
		};
		const timer = setTimeout(() => void ask(), asked ? 300 : 0);
		asked = true;
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});
	return {
		get changes() {
			return changes;
		},
		get status() {
			return status;
		},
	};
}
