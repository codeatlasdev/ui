// ─── createChatStream: the frames of an AI message stream over fetch ────────────────────────────
// An answer streams as `data: {json}` frames ended by `data: [DONE]` (the public message stream protocol, read
// here without importing any SDK). This client survives what a phone does to a tab: a reload mid-answer resumes
// the run through the same endpoint, a dropped connection resumes without repeating text, and stop() cancels it.
// No imports: a worker or a plain script can use it.

export interface ChatStreamError {
	/**
	 * `run_in_progress`: the server answered 409, an answer is already being written (a state, not a failure to
	 * show as text). `http`: any other refusal, with `status`. `network`: the connection kept dropping.
	 * `frame`: one frame was not JSON; the stream goes on.
	 */
	code: "run_in_progress" | "http" | "network" | "frame";
	status?: number;
}

export interface ChatStreamEnd {
	/**
	 * `done`: the `[DONE]` frame arrived. `idle`: the server answered 204, nothing is running (the run ended, or
	 * there was none to resume). `stopped`: `stop()` was called.
	 */
	reason: "done" | "idle" | "stopped";
}

export interface ChatStreamOptions {
	/** The endpoint that streams the run (and resumes it: it answers 204 when nothing runs). */
	url: string | URL;
	/** Called once per frame, parsed from JSON, in order, never twice for the same frame. */
	onFrame: (frame: unknown) => void;
	onEnd?: (end: ChatStreamEnd) => void;
	onError?: (error: ChatStreamError) => void;
	/** Shapes each request (method, headers, body). `resume` is true after a dropped connection or a reload. */
	prepare?: (info: { resume: boolean }) => RequestInit | Promise<RequestInit>;
	/** The endpoint `stop()` POSTs to, so the server stops writing the answer. */
	stopUrl?: string | URL;
	/** Reconnect attempts after a drop before giving up with `network`. @default 5 */
	retries?: number;
	/** @default the global `fetch` */
	fetch?: typeof fetch;
}

export interface ChatStream {
	/** Closes the reader at once and asks the server to stop the run, once. Never throws; calling it again does nothing. */
	stop(): Promise<void>;
}

const DONE = "[DONE]";

/**
 * Streams a chat run and keeps it going.
 *
 * - A dropped connection (or a stream that ends without `[DONE]`) resumes after 1 s, 2 s, 4 s ... through the same
 *   endpoint with `prepare({ resume: true })`. The server replays the run from its start; the frames already
 *   handed to `onFrame` are skipped, so the text is never doubled.
 * - 204 ends it without an error: nothing is running. 409 is `{ code: "run_in_progress" }`, never text.
 * - `stop()` aborts the request (the reader is closed in the same tick) and POSTs `stopUrl` once.
 */
export function createChatStream(options: ChatStreamOptions): ChatStream {
	const doFetch = options.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
	const maxRetries = options.retries ?? 5;
	let controller: AbortController | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let finished = false;
	let stopping: Promise<void> | undefined;
	let delivered = 0;
	let attempt = 0;

	function end(reason: ChatStreamEnd["reason"]) {
		if (finished) return;
		finished = true;
		clearTimeout(timer);
		controller?.abort();
		options.onEnd?.({ reason });
	}

	function fail(error: ChatStreamError) {
		if (finished) return;
		finished = true;
		clearTimeout(timer);
		controller?.abort();
		options.onError?.(error);
	}

	function resume() {
		if (finished) return;
		if (attempt >= maxRetries) return fail({ code: "network" });
		timer = setTimeout(() => void connect(true), Math.min(1000 * 2 ** attempt, 30_000));
		attempt++;
	}

	function read(block: string, position: number): boolean {
		const data = block
			.split("\n")
			.filter((line) => line.startsWith("data:"))
			.map((line) => line.slice(5).replace(/^ /, ""))
			.join("\n");
		if (!data) return false;
		if (data === DONE) {
			end("done");
			return true;
		}
		// The replay of a resumed run starts over: what was already delivered is skipped by position.
		if (position <= delivered) return false;
		delivered = position;
		try {
			options.onFrame(JSON.parse(data));
		} catch (error) {
			if (error instanceof SyntaxError) options.onError?.({ code: "frame" });
			else throw error;
		}
		return false;
	}

	async function connect(isResume: boolean) {
		if (finished) return;
		const ctrl = new AbortController();
		controller = ctrl;
		try {
			const init = (await options.prepare?.({ resume: isResume })) ?? {};
			const response = await doFetch(String(options.url), { ...init, signal: ctrl.signal });
			if (finished || controller !== ctrl) return;
			if (response.status === 204) return end("idle");
			if (response.status === 409) return fail({ code: "run_in_progress", status: 409 });
			if (!response.ok || !response.body) return fail({ code: "http", status: response.status });

			const reader = response.body.getReader();
			const decoder = new TextDecoder();
			let buffer = "";
			let position = 0;
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, "\n");
				let split = buffer.indexOf("\n\n");
				while (split !== -1) {
					const block = buffer.slice(0, split);
					buffer = buffer.slice(split + 2);
					if (block.includes("data:")) position++;
					if (read(block, position)) return;
					split = buffer.indexOf("\n\n");
				}
				// A frame that reached us proves the connection is good again.
				attempt = 0;
			}
			if (controller === ctrl) resume();
		} catch {
			// An abort is `stop()` or an end we already decided; anything else is a drop to resume from.
			if (!finished && controller === ctrl && !ctrl.signal.aborted) resume();
		}
	}

	void connect(false);

	return {
		stop() {
			stopping ??= (async () => {
				const wasFinished = finished;
				end("stopped");
				if (wasFinished || !options.stopUrl) return;
				try {
					await doFetch(String(options.stopUrl), { method: "POST" });
				} catch {
					// The run may keep going on the server; the reader is closed either way.
				}
			})();
			return stopping;
		},
	};
}
