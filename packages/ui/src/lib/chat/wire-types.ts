// The AG-UI 1.0 shapes the runtime reads and writes. Declared here so nothing needs `@ag-ui/*`.

export interface ToolCall {
	id: string;
	type: "function";
	function: { name: string; arguments: string };
}

/** A part of a user message (AG-UI `ContentPart`). */
export type ContentPart =
	| { type: "text"; text: string }
	| {
			type: "image" | "audio" | "video" | "document";
			source:
				| { type: "data"; value: string; mimeType: string }
				| { type: "url"; value: string; mimeType?: string };
			metadata?: { name?: string };
	  };

export interface Message {
	id: string;
	role: "user" | "assistant" | "tool" | "reasoning" | "activity" | "system" | "developer";
	content?: any;
	name?: string;
	toolCalls?: ToolCall[];
	toolCallId?: string;
	error?: string;
	activityType?: string;
	subagentRunId?: string;
	encryptedValue?: string;
	metadata?: unknown;
}

export interface Interrupt {
	id: string;
	reason: string;
	message?: string;
	toolCallId?: string;
	responseSchema?: unknown;
	/** ISO 8601. */
	expiresAt?: string;
	metadata?: unknown;
}

export interface ResumeEntry {
	interruptId: string;
	status: "resolved" | "cancelled";
	payload?: unknown;
}

export interface TokenUsage {
	inputTokens?: number;
	outputTokens?: number;
	totalTokens?: number;
	model?: string;
	provider?: string;
}

export interface Context {
	description: string;
	value: string;
}

export interface RunAgentInput {
	threadId: string;
	runId: string;
	state: unknown;
	messages: Message[];
	tools: { name: string; description: string; parameters: unknown }[];
	context: Context[];
	forwardedProps: unknown;
	resume?: ResumeEntry[];
}

/** An AG-UI event. Unknown types are ignored. */
export interface AgentEvent {
	type: string;
	[field: string]: any;
}

interface Subscribable {
	subscribe(observer: {
		next(event: AgentEvent): void;
		error(error: unknown): void;
		complete(): void;
	}): { unsubscribe(): void };
}

/** Anything that runs an agent: `mockAgent`, an `HttpAgent` of `@ag-ui/client`, or your own transport. */
export interface ChatAgent {
	run(input: any, options?: { signal?: AbortSignal }): AsyncIterable<AgentEvent> | Subscribable;
}
