// Runs and turns: what the runtime records and what a view draws.
import type { Feedback } from "../components/Chat/chat.js";
import type { Context, Message, ResumeEntry, TokenUsage } from "./wire-types.js";

export type ChatErrorCode = "run_in_progress" | "rate_limited" | "network" | "timeout" | "unknown";

export interface ChatFailure {
	code: ChatErrorCode;
	message?: string;
	/** HTTP status, when the server answered with one. */
	status?: number;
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
	/** Length of `messages` when the run began: a replay cuts back to it. */
	from?: number;
	/** When each tool call and thought of a live run started, and how long it took. */
	times?: Record<string, { at: number; ms?: number }>;
	/** Sources the agent named (a `CUSTOM` event `sources`). */
	sources?: TurnSourceItem[];
	/** The answers this run carried: a retry sends them again. */
	resume?: ResumeEntry[];
	error?: ChatFailure;
}

/** Something a turn read and can cite. `key` is what a `[#key]` marker names. */
export interface TurnSourceItem {
	title: string;
	url?: string;
	key?: string;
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
	/** Time it took, on a live run only. */
	durationMs?: number;
}

export type TurnPart =
	| { kind: "text"; id: string; text: string }
	| { kind: "reasoning"; id: string; text: string; durationMs?: number }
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
	/** What the turn read, once each, in order: the numbers of its citation markers. */
	sources?: TurnSourceItem[];
	versions?: { current: number; total: number };
	rating?: Feedback | null;
}
