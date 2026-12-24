// One tool call of a turn, with the state its result and its run give it.
import { parsePartial } from "./json.js";
import type { Message, ToolCall, ToolState, ToolTurnPart, TurnStatus } from "./types.js";

export const outputOf = (content: unknown) => {
	if (typeof content !== "string") return content;
	try {
		return JSON.parse(content);
	} catch {
		return content;
	}
};

function parses(json: string) {
	try {
		JSON.parse(json || "{}");
		return true;
	} catch {
		return false;
	}
}

export function toolPart(
	call: ToolCall,
	result: Message | undefined,
	status: TurnStatus,
	waiting: boolean,
	durationMs?: number
): ToolTurnPart {
	const state: ToolState = result
		? result.error === "denied" || result.error === "cancelled"
			? result.error
			: result.error
				? "error"
				: "done"
		: waiting
			? "awaiting_approval"
			: status === "running"
				? parses(call.function.arguments)
					? "running"
					: "streaming"
				: status === "waiting"
					? "running"
					: "cancelled";
	return {
		kind: "tool",
		id: call.id,
		name: call.function.name,
		input: parsePartial(call.function.arguments),
		output: result && !result.error ? outputOf(result.content) : undefined,
		errorText: result?.error,
		state,
		durationMs,
	};
}
