// Opening the assistant from anywhere in the page, and "ask about this" on an element.
import { attachable } from "../actions/attachable.js";
import { signedIn } from "../state/storage.js";
import type { ContextItem } from "./types.js";

export interface AgentRequest {
	/** Sent as the question. */
	prompt?: string;
	context?: ContextItem | ContextItem[];
}

const windows = new Set<(request: AgentRequest) => void>();
let waiting: { request: AgentRequest; user: string | undefined } | undefined;

/** Opens the mounted `AgentWindow`, or does so as soon as one mounts. */
export function openAgent(request: AgentRequest = {}) {
	const open = [...windows].at(-1);
	if (open) open(request);
	else waiting = { request, user: signedIn() };
}

export function onAgentRequest(open: (request: AgentRequest) => void): () => void {
	windows.add(open);
	if (waiting) {
		const { request, user } = waiting;
		waiting = undefined;
		if (user === signedIn()) open(request);
	}
	return () => void windows.delete(open);
}

/** The drag type of a context item. */
export const CONTEXT_TYPE = "application/x-ca-context";

const items = new WeakMap<Element, ContextItem>();

/**
 * Marks an element as something to ask about: it can be dragged onto the chat, and `Alt+Shift+J` asks about
 * it while it has focus or is selected (`aria-selected`, or a ticked box inside).
 *
 *   <tr tabindex="0" {@attach askContext({ id: 'o42', label: 'Order 42', value: 'order://42' })}>
 */
export const askContext = /* @__PURE__ */ attachable<HTMLElement, ContextItem>((node, item) => {
	items.set(node, item);
	node.setAttribute("data-ca-context", "");
	node.draggable = true;
	const drag = (e: DragEvent) => e.dataTransfer?.setData(CONTEXT_TYPE, JSON.stringify(item));
	node.addEventListener("dragstart", drag);
	return {
		destroy() {
			items.delete(node);
			node.removeAttribute("data-ca-context");
			node.removeEventListener("dragstart", drag);
		},
	};
});

/** A dropped item, or nothing when the payload is not one. */
export function readContext(data: string): ContextItem | undefined {
	try {
		const { id, label, value } = JSON.parse(data) as Partial<ContextItem>;
		if (typeof id === "string" && typeof label === "string" && typeof value === "string")
			return { id, label, value };
	} catch {
		return undefined;
	}
}

const selectedContext = (): ContextItem[] =>
	[...document.querySelectorAll("[data-ca-context]")]
		.filter((el) => el.matches('[aria-selected="true"]') || el.querySelector("input:checked"))
		.flatMap((el) => items.get(el) ?? [])
		.slice(0, 5);

/** What the person points at: selected text, else the focused element, else the ticked ones. */
export function subject(): ContextItem[] {
	const selection = window.getSelection();
	const text = selection?.toString().trim().slice(0, 1000);
	if (text && !selection?.anchorNode?.parentElement?.closest("[data-private], .ca-agent-chat"))
		return [{ id: "selection", label: text.slice(0, 40), value: text }];
	const focused = document.activeElement?.closest("[data-ca-context]");
	const item = focused && items.get(focused);
	return item ? [item] : selectedContext();
}
