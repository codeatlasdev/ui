// The events that build messages and state.
import { applyPatch } from "./json.js";
import { resultOf, type RunTarget } from "./reducer.js";
import type { AgentEvent, Message } from "./types.js";

/** The ids of the chunk events that are still open, per run. */
export interface Chunks {
	text?: string;
	reasoning?: string;
	tool?: string;
}

const byId = (messages: Message[], id: string) => {
	for (let i = messages.length - 1; i >= 0; i--) if (messages[i]?.id === id) return messages[i];
	return undefined;
};

function push(to: RunTarget, message: Message): Message {
	to.messages.push(message);
	// Read back: in a reactive list the stored object is the proxy.
	return to.messages[to.messages.length - 1] as Message;
}

const callOf = (messages: Message[], id: string) => {
	for (let i = messages.length - 1; i >= 0; i--)
		for (const call of messages[i]?.toolCalls ?? []) if (call.id === id) return call;
	return undefined;
};

export function applyMessageEvent(to: RunTarget, event: AgentEvent, chunks: Chunks) {
	const sub = event.subagentRunId as string | undefined;
	const open = (id: string, role: Message["role"]) =>
		byId(to.messages, id) ??
		push(to, { id, role, content: "", ...(sub && { subagentRunId: sub }) });
	const startCall = (id: string, name: string, parent?: string) => {
		if (callOf(to.messages, id)) return;
		let message = parent ? byId(to.messages, parent) : undefined;
		const last = to.messages[to.messages.length - 1];
		if (!message && last?.role === "assistant" && !last.content && last.subagentRunId === sub)
			message = last;
		message ??= push(to, {
			id: parent && !byId(to.messages, parent) ? parent : `msg-${id}`,
			role: "assistant",
			...(sub && { subagentRunId: sub }),
		});
		message.toolCalls ??= [];
		message.toolCalls.push({ id, type: "function", function: { name, arguments: "" } });
	};
	switch (event.type) {
		case "TEXT_MESSAGE_START":
			open(event.messageId, event.role ?? "assistant");
			break;
		case "TEXT_MESSAGE_CONTENT":
			open(event.messageId, "assistant").content += event.delta;
			break;
		case "TEXT_MESSAGE_CHUNK": {
			chunks.text = event.messageId ?? chunks.text;
			if (chunks.text && event.delta)
				open(chunks.text, event.role ?? "assistant").content += event.delta;
			break;
		}
		case "REASONING_MESSAGE_START":
			open(event.messageId, "reasoning");
			break;
		case "REASONING_MESSAGE_CONTENT":
			open(event.messageId, "reasoning").content += event.delta;
			break;
		case "REASONING_MESSAGE_CHUNK":
			chunks.reasoning = event.messageId ?? chunks.reasoning;
			if (chunks.reasoning && event.delta)
				open(chunks.reasoning, "reasoning").content += event.delta;
			break;
		case "TOOL_CALL_START":
			startCall(event.toolCallId, event.toolCallName, event.parentMessageId);
			break;
		case "TOOL_CALL_ARGS": {
			const call = callOf(to.messages, event.toolCallId);
			if (call) call.function.arguments += event.delta;
			break;
		}
		case "TOOL_CALL_CHUNK": {
			chunks.tool = event.toolCallId ?? chunks.tool;
			if (!chunks.tool) break;
			if (event.toolCallName) startCall(chunks.tool, event.toolCallName, event.parentMessageId);
			const call = callOf(to.messages, chunks.tool);
			if (call && event.delta) call.function.arguments += event.delta;
			break;
		}
		case "TOOL_CALL_RESULT":
			if (!resultOf(to.messages, event.toolCallId))
				push(to, {
					id: event.messageId,
					role: "tool",
					toolCallId: event.toolCallId,
					content: event.content,
					...(sub && { subagentRunId: sub }),
				});
			break;
		case "STATE_SNAPSHOT":
			to.state = event.snapshot;
			break;
		case "STATE_DELTA":
			to.state = applyPatch(to.state, event.delta);
			break;
		case "MESSAGES_SNAPSHOT": {
			// The snapshot wins; reasoning and activity it does not carry stay after the message they followed.
			const next: Message[] = [...event.messages];
			const ids = new Set(next.map((m) => m.id));
			let after: string | undefined;
			for (const m of to.messages) {
				if ((m.role === "activity" || m.role === "reasoning") && !ids.has(m.id)) {
					const at = after === undefined ? 0 : next.findIndex((n) => n.id === after) + 1;
					next.splice(at || next.length, 0, m);
					after = m.id;
				} else if (ids.has(m.id)) after = m.id;
			}
			to.messages.splice(0, to.messages.length, ...next);
			break;
		}
		case "ACTIVITY_SNAPSHOT": {
			const old = byId(to.messages, event.messageId);
			if (!old)
				push(to, {
					id: event.messageId,
					role: "activity",
					activityType: event.activityType,
					content: event.content,
					...(sub && { subagentRunId: sub }),
				});
			else if (event.replace !== false) old.content = event.content;
			break;
		}
		case "ACTIVITY_DELTA": {
			const old = byId(to.messages, event.messageId);
			if (old) old.content = applyPatch(old.content, event.patch);
			break;
		}
	}
}
