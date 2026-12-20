import { afterEach, beforeEach, describe, expect, it, jest } from "bun:test";
import { createChatStream } from "../../src/lib/offline/chat-stream.js";

/**
 * #1116 (chat streams): the frames of an AI message stream (`data: {json}`, ended by `data: [DONE]`) over fetch.
 * A page that reloads mid-answer resumes it without repeating text, 204 ends quietly, 409 is a code and stop
 * closes the reader and cancels the run once.
 */

type Step = { status?: number; chunks?: string[]; hang?: boolean; breakAfter?: boolean };
const enc = new TextEncoder();

function respond(step: Step, signal: AbortSignal): Response {
	const status = step.status ?? 200;
	if (status >= 300 || status === 204) return new Response(null, { status });
	const chunks = [...(step.chunks ?? [])];
	return new Response(
		new ReadableStream<Uint8Array>({
			pull(controller) {
				const next = chunks.shift();
				if (next !== undefined) return controller.enqueue(enc.encode(next));
				if (step.breakAfter) return controller.error(new TypeError("network error"));
				if (!step.hang) return controller.close();
				return new Promise<void>((_, reject) =>
					signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))
				);
			},
		}),
		{ status }
	);
}

function script(steps: Step[]) {
	const calls: { url: string; init?: RequestInit }[] = [];
	const fetchFn = (async (input: URL | string, init?: RequestInit) => {
		const url = String(input);
		calls.push({ url, init });
		if (url.endsWith("/stop")) return new Response(null, { status: 200 });
		const step =
			steps[Math.min(calls.filter((c) => !c.url.endsWith("/stop")).length - 1, steps.length - 1)];
		return respond(step, init?.signal as AbortSignal);
	}) as unknown as typeof fetch;
	return { calls, fetchFn };
}

const frame = (o: unknown) => `data: ${JSON.stringify(o)}\n\n`;
const drain = async () => {
	for (let i = 0; i < 40; i++) await Promise.resolve();
};
const advance = async (ms: number) => {
	jest.advanceTimersByTime(ms);
	await drain();
};

let open: { stop(): Promise<void> }[] = [];
function start(steps: Step[], extra: Record<string, unknown> = {}) {
	const { calls, fetchFn } = script(steps);
	const frames: unknown[] = [];
	const ends: unknown[] = [];
	const errors: unknown[] = [];
	const stream = createChatStream({
		url: "https://app.test/chat/stream",
		fetch: fetchFn,
		onFrame: (f) => frames.push(f),
		onEnd: (e) => ends.push(e),
		onError: (e) => errors.push(e),
		...extra,
	});
	open.push(stream);
	return { stream, calls, frames, ends, errors };
}

beforeEach(() => jest.useFakeTimers());
afterEach(async () => {
	for (const s of open) await s.stop();
	open = [];
	jest.useRealTimers();
});

describe("createChatStream (#1116)", () => {
	it("hands over each JSON frame and ends on [DONE]", async () => {
		const { frames, ends, errors } = start([
			{
				chunks: [
					frame({ type: "text-delta", delta: "Hel" }),
					frame({ type: "text-delta", delta: "lo" }),
					"data: [DONE]\n\n",
				],
			},
		]);
		await drain();
		expect(frames).toEqual([
			{ type: "text-delta", delta: "Hel" },
			{ type: "text-delta", delta: "lo" },
		]);
		expect(ends).toEqual([{ reason: "done" }]);
		expect(errors).toEqual([]);
	});

	it("reads a frame split across chunks", async () => {
		const whole = frame({ type: "text-delta", delta: "split" });
		const { frames } = start([{ chunks: [whole.slice(0, 9), whole.slice(9), "data: [DONE]\n\n"] }]);
		await drain();
		expect(frames).toEqual([{ type: "text-delta", delta: "split" }]);
	});

	it("a frame that is not JSON is reported and does not stop the stream", async () => {
		const { frames, errors } = start([
			{ chunks: ["data: {oops\n\n", frame({ type: "finish" }), "data: [DONE]\n\n"] },
		]);
		await drain();
		expect(frames).toEqual([{ type: "finish" }]);
		expect(errors).toEqual([{ code: "frame" }]);
	});

	it("204 means nothing is running: it ends without an error and does not reconnect", async () => {
		const { calls, ends, errors } = start([{ status: 204 }]);
		await drain();
		await advance(120_000);
		expect(ends).toEqual([{ reason: "idle" }]);
		expect(errors).toEqual([]);
		expect(calls).toHaveLength(1);
	});

	it("409 arrives as run_in_progress, not as text, and does not reconnect", async () => {
		const { errors, calls, ends } = start([{ status: 409 }]);
		await drain();
		await advance(120_000);
		expect(errors).toEqual([{ code: "run_in_progress", status: 409 }]);
		expect(calls).toHaveLength(1);
		expect(ends).toEqual([]);
	});

	it("another failing status is an http error", async () => {
		const { errors } = start([{ status: 500 }]);
		await drain();
		expect(errors).toEqual([{ code: "http", status: 500 }]);
	});

	it("a dropped connection resumes and skips the frames it already delivered", async () => {
		const a = frame({ n: 1 });
		const b = frame({ n: 2 });
		const c = frame({ n: 3 });
		const { frames, calls, ends } = start([
			{ chunks: [a, b], breakAfter: true },
			{ chunks: [a, b, c, "data: [DONE]\n\n"] },
		]);
		await drain();
		expect(frames).toEqual([{ n: 1 }, { n: 2 }]);
		await advance(1000);
		expect(calls).toHaveLength(2);
		// The replay repeats n 1 and n 2: the text must not be doubled.
		expect(frames).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }]);
		expect(ends).toEqual([{ reason: "done" }]);
	});

	it("a stream that closes without [DONE] resumes too", async () => {
		const { frames, calls, ends } = start([
			{ chunks: [frame({ n: 1 })] },
			{ chunks: [frame({ n: 1 }), frame({ n: 2 }), "data: [DONE]\n\n"] },
		]);
		await drain();
		await advance(1000);
		expect(calls).toHaveLength(2);
		expect(frames).toEqual([{ n: 1 }, { n: 2 }]);
		expect(ends).toEqual([{ reason: "done" }]);
	});

	it("gives up with a network error after its retries", async () => {
		const { errors, calls } = start([{ chunks: [], breakAfter: true }], { retries: 2 });
		await drain();
		await advance(1000);
		await advance(2000);
		await advance(60_000);
		expect(calls).toHaveLength(3);
		expect(errors).toEqual([{ code: "network" }]);
	});

	it("a resume that finds the run over (204) ends it quietly", async () => {
		const { ends, errors } = start([
			{ chunks: [frame({ n: 1 })], breakAfter: true },
			{ status: 204 },
		]);
		await drain();
		await advance(1000);
		expect(ends).toEqual([{ reason: "idle" }]);
		expect(errors).toEqual([]);
	});

	it("prepare shapes every request, and says whether it is a resume", async () => {
		const seen: unknown[] = [];
		const { calls } = start([{ chunks: [frame({ n: 1 })], breakAfter: true }, { hang: true }], {
			prepare: (info: { resume: boolean }) => {
				seen.push(info);
				return { headers: { authorization: "Bearer t" } };
			},
		});
		await drain();
		await advance(1000);
		expect(seen).toEqual([{ resume: false }, { resume: true }]);
		expect(new Headers(calls[1].init?.headers).get("authorization")).toBe("Bearer t");
	});

	it("stop closes the reader at once and cancels the run once", async () => {
		const { stream, calls, ends } = start([{ chunks: [frame({ n: 1 })], hang: true }], {
			stopUrl: "https://app.test/chat/stop",
		});
		await drain();
		const before = Date.now();
		const request = calls[0].init?.signal as AbortSignal;
		expect(request.aborted).toBe(false);
		await stream.stop();
		expect(request.aborted).toBe(true);
		await stream.stop();
		expect(Date.now() - before).toBeLessThan(100);
		expect(calls.filter((c) => c.url.endsWith("/stop"))).toHaveLength(1);
		expect(calls.find((c) => c.url.endsWith("/stop"))?.init?.method).toBe("POST");
		expect(ends).toEqual([{ reason: "stopped" }]);
		await advance(120_000);
		expect(calls.filter((c) => !c.url.endsWith("/stop"))).toHaveLength(1);
	});

	it("stop after the run finished asks the server for nothing", async () => {
		const { stream, calls, ends } = start([{ chunks: ["data: [DONE]\n\n"] }], {
			stopUrl: "https://app.test/chat/stop",
		});
		await drain();
		await stream.stop();
		expect(calls.filter((c) => c.url.endsWith("/stop"))).toHaveLength(0);
		expect(ends).toEqual([{ reason: "done" }]);
	});

	it("a failing stop request does not throw", async () => {
		const fetchFn = (async (input: URL | string, init?: RequestInit) => {
			if (String(input).endsWith("/stop")) throw new TypeError("offline");
			return respond({ hang: true }, init?.signal as AbortSignal);
		}) as unknown as typeof fetch;
		const stream = createChatStream({
			url: "https://app.test/s",
			stopUrl: "https://app.test/stop",
			fetch: fetchFn,
			onFrame: () => {},
		});
		open.push(stream);
		await drain();
		await expect(stream.stop()).resolves.toBeUndefined();
	});
});
