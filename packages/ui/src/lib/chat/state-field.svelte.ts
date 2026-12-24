// A text field bound to one key of the shared state: the agent's changes keep the caret where it was.
import type { AgentChatController } from "./types.js";

/** Where a caret at `at` in `before` belongs in `after`: with the text before it, else with the text after it. */
export function keptCaret(before: string, after: string, at: number): number {
	if (after.startsWith(before.slice(0, at))) return at;
	const tail = before.slice(at);
	return tail && after.endsWith(tail) ? after.length - tail.length : Math.min(at, after.length);
}

/**
 *   <textarea {@attach stateField(chat, "draft")}></textarea>
 */
export function stateField(chat: AgentChatController, key: string) {
	return (node: HTMLInputElement | HTMLTextAreaElement) => {
		const write = () => chat.setState({ ...chat.state, [key]: node.value });
		node.addEventListener("input", write);
		$effect(() => {
			const next = String(chat.state?.[key] ?? "");
			const before = node.value;
			if (before === next) return;
			const { selectionStart, selectionEnd } = node;
			node.value = next;
			if (selectionStart === null || selectionEnd === null) return;
			node.setSelectionRange(
				keptCaret(before, next, selectionStart),
				keptCaret(before, next, selectionEnd)
			);
		});
		return () => node.removeEventListener("input", write);
	};
}
