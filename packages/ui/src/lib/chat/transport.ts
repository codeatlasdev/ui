// The AG-UI HTTP binding: one POST of a `RunAgentInput`, answered by server-sent events.
import type { AgentChatOptions, AgentEvent, ChatAgent, RunAgentInput } from "./types.js";

export class HttpError extends Error {
	constructor(
		readonly status: number,
		/** Seconds, from `Retry-After`. */
		readonly retryAfter?: number
	) {
		super(`HTTP ${status}`);
	}
}

/** The `data:` payload of every frame of a server-sent event stream. */
async function* frames(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	try {
		for (;;) {
			const { done, value } = await reader.read();
			buffer += done ? "\n\n" : decoder.decode(value, { stream: true });
			const blocks = buffer.split(/\r?\n\r?\n/);
			buffer = blocks.pop() as string;
			for (const block of blocks) {
				const data = block
					.split(/\r?\n/)
					.filter((line) => line.startsWith("data:"))
					.map((line) => line.slice(line[5] === " " ? 6 : 5))
					.join("\n");
				if (data) yield data;
			}
			if (done) return;
		}
	} finally {
		reader.cancel().catch(() => {});
	}
}

async function* http(
	url: string,
	input: RunAgentInput | null,
	options: AgentChatOptions,
	signal: AbortSignal
): AsyncGenerator<AgentEvent> {
	const headers = {
		accept: "text/event-stream",
		...(input && { "content-type": "application/json" }),
		...(await options.headers?.()),
	};
	const response = await (options.fetch ?? fetch)(url, {
		method: input ? "POST" : "GET",
		headers,
		body: input ? JSON.stringify(input) : undefined,
		signal,
	});
	if (!response.ok || !response.body) {
		const after = Number(response.headers.get("retry-after"));
		throw new HttpError(response.status, after > 0 ? after : undefined);
	}
	for await (const data of frames(response.body)) {
		if (data === "[DONE]") return;
		yield JSON.parse(data) as AgentEvent;
	}
}

/** An observable (`HttpAgent.run`) read as an async iterable. */
async function* observed(
	source: Extract<ReturnType<ChatAgent["run"]>, { subscribe: unknown }>,
	signal: AbortSignal
): AsyncGenerator<AgentEvent> {
	const queue: AgentEvent[] = [];
	let end: { error?: unknown } | null = null;
	let wake = () => {};
	const subscription = source.subscribe({
		next: (event) => {
			queue.push(event);
			wake();
		},
		error: (error) => {
			end = { error };
			wake();
		},
		complete: () => {
			end = {};
			wake();
		},
	});
	const abort = () => wake();
	signal.addEventListener("abort", abort);
	try {
		while (!signal.aborted) {
			if (queue.length) yield queue.shift() as AgentEvent;
			else if (end) {
				const { error } = end as { error?: unknown };
				if (error) throw error;
				return;
			} else
				await new Promise<void>((resolve) => {
					wake = resolve;
				});
		}
	} finally {
		signal.removeEventListener("abort", abort);
		subscription.unsubscribe();
	}
}

/** The events of one run, from a URL or an agent object. */
export function runEvents(
	input: RunAgentInput,
	options: AgentChatOptions,
	signal: AbortSignal,
	/** Reads a running answer again instead of starting one. */
	replay?: string
): AsyncIterable<AgentEvent> {
	const { agent } = options;
	if (replay) return http(replay, null, options, signal);
	if (typeof agent === "string" || agent instanceof URL)
		return http(String(agent), input, options, signal);
	// An `HttpAgent` keeps one AbortController: two threads need a clone each.
	const own = agent as ChatAgent & {
		clone?: () => ChatAgent;
		abortController?: AbortController;
	};
	const one = (own.clone?.() ?? own) as typeof own;
	if (one.abortController) {
		const controller = new AbortController();
		one.abortController = controller;
		signal.addEventListener("abort", () => controller.abort(), { once: true });
	}
	const result = one.run(input, { signal });
	return "subscribe" in result ? observed(result, signal) : result;
}
