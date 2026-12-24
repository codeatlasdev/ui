// A full page chat on screen hides the launcher and the window: one conversation, never two.
import { getContext, setContext, untrack } from "svelte";

const IN_WINDOW = Symbol("ca-agent-window");

let pages = $state(0);

export const pageChats = {
	get count() {
		return pages;
	},
};

/** Called by the window, so the chat inside it is not counted as a page. */
export const markWindow = () => setContext(IN_WINDOW, true);

/** Call at component init of `AgentChat`. */
export function usePageChat() {
	if (getContext(IN_WINDOW)) return;
	$effect(() => {
		untrack(() => pages++);
		return () => void untrack(() => pages--);
	});
}
