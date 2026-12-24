import type { ToolPart, ToolState } from "../components/Chat/chat.js";
import type { ToolTurnPart } from "./types.js";

const CARD_STATE: Record<ToolTurnPart["state"], ToolState> = {
	streaming: "pending",
	running: "running",
	awaiting_approval: "awaiting_approval",
	done: "done",
	error: "error",
	denied: "cancelled",
	cancelled: "cancelled",
};

/** A turn's tool call as the part `ToolCallCard` draws. */
export function cardPart(part: ToolTurnPart): ToolPart {
	return {
		name: part.name,
		state: CARD_STATE[part.state],
		input: part.input,
		output: part.output,
		errorText: part.errorText,
		durationMs: (part.durationMs ?? 0) > 2000 ? part.durationMs : undefined,
	};
}
