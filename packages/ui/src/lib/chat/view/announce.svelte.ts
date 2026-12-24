// The log itself is silent; one polite status per change. Call at component init.
import { untrack } from "svelte";
import { agentChat } from "../../i18n/groups/agentChat.js";
import { useMessages } from "../../i18n/state.svelte.js";
import { announce } from "../../utils/announce.js";
import type { AgentChatController } from "../types.js";

export function useStatusAnnouncements(chat: () => AgentChatController) {
	const t = useMessages(agentChat);
	let spoken = "";
	const busy = (status: string) => status === "submitted" || status === "streaming";

	function ready() {
		const last = chat().turns.at(-1);
		if (last?.status === "stopped") return announce(t().agentChat.stopped);
		const part = last?.parts.findLast((p) => p.kind === "text");
		const first = part?.kind === "text" ? part.text.split(/(?<=[.!?])\s/)[0] : "";
		announce(t().agentChat.ready((first ?? "").slice(0, 160)));
	}

	$effect(() => {
		const status = chat().status;
		untrack(() => {
			const was = spoken;
			spoken = status;
			if (status === "submitted" && !busy(was)) announce(t().agentChat.responding);
			else if (status === "waiting")
				announce(t().agentChat.waiting(chat().pending[0]?.request.summary ?? ""));
			else if (status === "ready" && busy(was)) ready();
		});
	});
}
