// Pure helpers over messages, shared by the event reducer, the turns and the runtime. No framework.
import { parsePartial } from "./json.js";
import type { ChatFailure, Interrupt, Message } from "./types.js";

/** A position in a conversation: the id of the message before it. */
export const versionKey = (messages: readonly Message[], at: number) => messages[at - 1]?.id ?? "";

export interface RunTarget {
	messages: Message[];
	state: unknown;
	interrupts: Interrupt[];
}

export function failureFrom(code: string | undefined, message?: string): ChatFailure {
	const known =
		code === "overloaded"
			? "rate_limited"
			: code === "rate_limited" || code === "run_in_progress" || code === "timeout"
				? code
				: code === "network"
					? "network"
					: "unknown";
	return { code: known, message: known === "unknown" ? message : undefined };
}

const byId = (messages: Message[], id: string) => {
	for (let i = messages.length - 1; i >= 0; i--) if (messages[i]?.id === id) return messages[i];
	return undefined;
};

export const resultOf = (messages: readonly Message[], callId: string) =>
	messages.find((m) => m.role === "tool" && m.toolCallId === callId);

/** Every call without a result gets one, and half-written arguments become valid JSON, or the next run is refused. */
export function closeCalls(messages: Message[], reason: string) {
	for (let i = 0; i < messages.length; i++) {
		for (const call of messages[i]?.toolCalls ?? []) {
			if (resultOf(messages, call.id)) continue;
			call.function.arguments = JSON.stringify(parsePartial(call.function.arguments));
			messages.push({
				id: `result-${call.id}`,
				role: "tool",
				toolCallId: call.id,
				content: reason,
				error: reason,
			});
		}
	}
}

export const textOf = (message: Message | null | undefined): string => {
	const content = message?.content;
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content.map((p) => (p.type === "text" ? p.text : "")).join("");
};
