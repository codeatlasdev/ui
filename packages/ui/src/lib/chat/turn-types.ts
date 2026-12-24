// Runs and turns: what the runtime records and what a view draws.
import type { Feedback } from "../components/Chat/chat.js";
import type { Context, Message, ResumeEntry, TokenUsage } from "./wire-types.js";

export type ChatErrorCode = "run_in_progress" | "rate_limited" | "network" | "timeout" | "unknown";

export interface ChatFailure {
	code: ChatErrorCode;
	message?: string;
	/** Epoch ms of the automatic retry. */
	retryAt?: number;
}

export type RunStatus = "running" | "done" | "waiting" | "stopped" | "failed";

/** What messages alone cannot rebuild after a reload. */
export interface RunRecord {
	runId: string;
	/** The user message this run answers. */
	questionId: string;
	status: RunStatus;
	startedAt: number;
	endedAt?: number;
	/** The first event arrived. */
	received?: boolean;
	steps: { name: string; done: boolean }[];
	subagents: Record<
		string,
		{ name: string; status: "running" | "done" | "failed"; parent?: string }
	>;
	usage: TokenUsage[];
	/** Frontend calls this run left to the app. */
	pending?: string[];
	context?: Context[];
	/** The answers this run carried: a retry sends them again. */
	resume?: ResumeEntry[];
	error?: ChatFailure;
}

export type ToolState =
	| "streaming"
	| "running"
	| "awaiting_approval"
	| "done"
	| "error"
	| "denied"
	| "cancelled";

export type TurnStatus = "queued" | "running" | "waiting" | "done" | "stopped" | "failed";

export interface ToolTurnPart {
	kind: "tool";
	id: string;
	name: string;
	input: unknown;
	output?: unknown;
	errorText?: string;
	state: ToolState;
}

export type TurnPart =
	| { kind: "text"; id: string; text: string }
	| { kind: "reasoning"; id: string; text: string }
	| ToolTurnPart
	| { kind: "activity"; id: string; activityType: string; content: Record<string, unknown> }
	| {
			kind: "subagent";
			id: string;
			name: string;
			status: "running" | "done" | "failed";
			parts: TurnPart[];
	  };

export interface ChatTurn {
	/** Id of the question. */
	id: string;
	question: Message | null;
	parts: TurnPart[];
	status: TurnStatus;
	steps: RunRecord["steps"];
	usage: TokenUsage;
	startedAt?: number;
	durationMs?: number;
	error?: ChatFailure;
	versions?: { current: number; total: number };
	rating?: Feedback | null;
}
