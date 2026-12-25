// What happened while the window was closed: an answer, a request or a failure.
import { untrack } from "svelte";
import { agentLauncher } from "../../i18n/groups/agentLauncher.js";
import { useMessages } from "../../i18n/state.svelte.js";
import { announce } from "../../utils/announce.js";
import type { AgentChatController } from "../types.js";

/** Call at component init. */
export function useLauncherBadge(chat: () => AgentChatController, open: () => boolean) {
	const t = useMessages(agentLauncher);
	let kind = $state<"done" | "waiting" | "error" | null>(null);
	let before = "ready";
	$effect(() => {
		const status = chat().status;
		// An empty chat has nothing to tell: a new one, or another person's.
		const quiet = open() || !chat().messages.length;
		untrack(() => {
			const was = before;
			before = status;
			if (quiet) return void (kind = null);
			// Was "submitted" or "streaming".
			const answered = status === "ready" && /^s/.test(was);
			const next = status === "waiting" || status === "error" ? status : answered ? "done" : kind;
			if (next && next !== kind) announce(t().agentLauncher[next]);
			kind = next;
		});
	});
	return {
		get kind() {
			return kind;
		},
	};
}
