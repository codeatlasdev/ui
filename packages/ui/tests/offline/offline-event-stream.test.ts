import { afterEach, beforeEach, describe, expect, it, jest } from "bun:test";
import { createEventStream, type EventStreamOptions } from "../../src/lib/offline/event-stream.js";
import { globalStubs } from "../_helpers/stub-global.js";

const globals = globalStubs();

/**
 * #1116: an SSE client on fetch. `fetch` is a script of responses; the clock is fake, so a backoff of 4 s costs
 * no wall time. Jitter is 0 unless a test asks for it.
 */

type Step = {
	status?: number;
	headers?: Record<string, string>;
	chunks?: string[];
	hang?: boolean;
	fail?: boolean;
};

const enc = new TextEncoder();

/** A response whose body yields `chunks`, then stays open (`hang`) or ends. */
function response(step: Step, signal: AbortSignal): Response {
	const status = step.status ?? 200;
	if (status === 204 || status >= 300) return new Response(null, { status, headers: step.headers });
	const chunks = [...(step.chunks ?? [])];
	const body = new ReadableStream<Uint8Array>({
		pull(controller) {
			const next = chunks.shift();
			if (next !== undefined) return controller.enqueue(enc.encode(next));
			if (!step.hang) return controller.close();
			return new Promise<void>((_, reject) =>
				signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))
			);
		},
	});
	return new Response(body, {
		status,
		headers: { "content-type": "text/event-stream", ...step.headers },
	});
}

function script(steps: Step[]) {
	const calls: { url: string; headers: Headers }[] = [];
	const fetchFn = (async (input: URL | string, init?: RequestInit) => {
		calls.push({ url: String(input), headers: new Headers(init?.headers) });
		const step = steps[Math.min(calls.length - 1, steps.length - 1)];
		if (step.fail) throw new TypeError("Failed to fetch");
		return response(step, init?.signal as AbortSignal);
	}) as typeof fetch;
	return { calls, fetchFn };
}

const advance = async (ms: number) => {
	jest.advanceTimersByTime(ms);
	for (let i = 0; i < 20; i++) await Promise.resolve();
};
/** Lets pending reads settle without moving the clock. */
const drain = async () => {
	for (let i = 0; i < 30; i++) await Promise.resolve();
};

let open: { close(): void }[] = [];
function start(steps: Step[], extra: Partial<EventStreamOptions> = {}) {
	const { calls, fetchFn } = script(steps);
	const events: { event: string; data: string; id?: string }[] = [];
	const states: string[] = [];
	const errors: unknown[] = [];
	const stream = createEventStream({
		url: "https://app.test/stream",
		fetch: fetchFn,
		onEvent: (m) => events.push(m),
		onState: (s) => states.push(s),
		onError: (e) => errors.push(e),
		jitterMs: 0,
		...extra,
	});
	open.push(stream);
	return { stream, calls, events, states, errors };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
	for (const s of open) s.close();
	open = [];
	globals.restore();
	jest.useRealTimers();
});

describe("createEventStream: reading (#1116)", () => {
	it("parses events, ids, custom event names, multi-line data and ignores heartbeats", async () => {
		const { events, states } = start([
			{
				chunks: [": hi\n\n", "id: 7\ndata: one\n\n", "event: sync\ndata: a\ndata: b\n\n"],
				hang: true,
			},
		]);
		await drain();
		expect(events).toEqual([
			{ event: "message", data: "one", id: "7" },
			{ event: "sync", data: "a\nb", id: undefined },
		]);
		expect(states).toEqual(["live"]);
	});

	it("reassembles an event split across chunks, CRLF included", async () => {
		const { events } = start([
			{ chunks: ["data: hel", "lo\r\n\r", "\ndata: world\r\n\r\n"], hang: true },
		]);
		await drain();
		expect(events.map((e) => e.data)).toEqual(["hello", "world"]);
	});

	it("sends the auth headers and the accept header", async () => {
		const { calls } = start([{ hang: true }], { headers: { authorization: "Bearer t" } });
		await drain();
		expect(calls[0].headers.get("authorization")).toBe("Bearer t");
		expect(calls[0].headers.get("accept")).toBe("text/event-stream");
	});
});

describe("createEventStream: reconnecting (#1116)", () => {
	it("reconnects after 1 s, 2 s, 4 s and caps at 30 s", async () => {
		const { calls } = start([{ fail: true }]);
		await drain();
		expect(calls).toHaveLength(1);
		const expected = [1000, 2000, 4000, 8000, 16_000, 30_000, 30_000];
		for (const [i, wait] of expected.entries()) {
			await advance(wait - 1);
			expect(calls, `before ${wait}`).toHaveLength(i + 1);
			await advance(1);
			expect(calls, `after ${wait}`).toHaveLength(i + 2);
		}
	});

	it("an ended stream reconnects too, and a connection that worked resets the backoff", async () => {
		const { calls } = start([
			{ chunks: ["data: a\n\n"] },
			{ fail: true },
			{ fail: true },
			{ chunks: ["data: b\n\n"] },
		]);
		await drain();
		await advance(1000);
		await advance(2000);
		expect(calls).toHaveLength(3);
		await advance(4000);
		expect(calls).toHaveLength(4);
		// The fourth connection read fine, then ended: the next wait is 1 s again, not 8 s.
		await advance(1000);
		expect(calls).toHaveLength(5);
	});

	it("adds jitter to every wait", async () => {
		const { calls } = start([{ fail: true }], { jitterMs: 1500, random: () => 1 });
		await drain();
		await advance(1000);
		expect(calls).toHaveLength(1);
		await advance(1500);
		expect(calls).toHaveLength(2);
	});

	it("reconnects when no bytes arrive for 45 s", async () => {
		const { calls, states } = start([{ chunks: ["data: a\n\n"], hang: true }, { hang: true }]);
		await drain();
		await advance(44_999);
		expect(calls).toHaveLength(1);
		await advance(1);
		expect(states).toContain("reconnecting");
		await advance(1000);
		expect(calls).toHaveLength(2);
	});

	it("a heartbeat comment keeps the connection alive", async () => {
		const enqueue: { push?: (s: string) => void } = {};
		const fetchFn = (async () =>
			new Response(
				new ReadableStream({
					start(c) {
						enqueue.push = (s) => c.enqueue(enc.encode(s));
					},
				}),
				{ status: 200 }
			)) as unknown as typeof fetch;
		const calls: number[] = [];
		const stream = createEventStream({
			url: "https://app.test/s",
			fetch: (input, init) => (calls.push(1), fetchFn(input, init)),
			onEvent: () => {},
		});
		open.push(stream);
		await drain();
		for (let i = 0; i < 4; i++) {
			await advance(40_000);
			enqueue.push?.(": ping\n\n");
			await drain();
		}
		expect(calls).toHaveLength(1);
	});

	it("resumes from the last event id on the next connection", async () => {
		const { calls } = start([
			{ chunks: ["id: 41\ndata: a\n\n", "id: 42\ndata: b\n\n"] },
			{ hang: true },
		]);
		await drain();
		await advance(1000);
		expect(calls[1].headers.get("last-event-id")).toBe("42");
	});

	it("starts from the cursor it was given, as a header or as a query parameter", async () => {
		const header = start([{ hang: true }], { cursor: "9" });
		await drain();
		expect(header.calls[0].headers.get("last-event-id")).toBe("9");
		const param = start([{ hang: true }], { cursor: "9", cursorParam: "since" });
		await drain();
		expect(new URL(param.calls[0].url).searchParams.get("since")).toBe("9");
		expect(param.calls[0].headers.get("last-event-id")).toBeNull();
	});

	it("a server retry field sets the next wait", async () => {
		const { calls } = start([{ chunks: ["retry: 5000\ndata: a\n\n"] }, { hang: true }]);
		await drain();
		await advance(4999);
		expect(calls).toHaveLength(1);
		await advance(1);
		expect(calls).toHaveLength(2);
	});
});

describe("createEventStream: refusals (#1116)", () => {
	it.each([401, 403])("%d stops for good", async (status) => {
		const { calls, states, errors, stream } = start([{ status }]);
		await drain();
		await advance(120_000);
		expect(calls).toHaveLength(1);
		expect(stream.state).toBe("closed");
		expect(states.at(-1)).toBe("closed");
		expect(errors).toEqual([{ status, fatal: true }]);
	});

	it("204 ends it without an error", async () => {
		const { calls, stream, errors } = start([{ status: 204 }]);
		await drain();
		await advance(120_000);
		expect(calls).toHaveLength(1);
		expect(stream.state).toBe("closed");
		expect(errors).toEqual([]);
	});

	it("503 with Retry-After waits that long, polls meanwhile and then reconnects", async () => {
		let polls = 0;
		const { calls, states } = start(
			[{ status: 503, headers: { "retry-after": "60" } }, { hang: true }],
			{
				poll: () => void polls++,
			}
		);
		await drain();
		expect(states).toContain("polling");
		expect(polls).toBe(1);
		await advance(59_999);
		expect(calls).toHaveLength(1);
		await advance(1);
		expect(calls).toHaveLength(2);
	});

	it("503 without Retry-After is an ordinary failure with backoff", async () => {
		const { calls, states } = start([{ status: 503 }, { hang: true }]);
		await drain();
		expect(states).toContain("reconnecting");
		await advance(1000);
		expect(calls).toHaveLength(2);
	});

	it("other statuses reconnect with backoff and report a non-fatal error", async () => {
		const { calls, errors } = start([{ status: 500 }, { hang: true }]);
		await drain();
		expect(errors).toEqual([{ status: 500, fatal: false }]);
		await advance(1000);
		expect(calls).toHaveLength(2);
	});
});

describe("createEventStream: safety net and shutdown (#1116)", () => {
	it("polls every 60 s while open, so a lost event is recovered", async () => {
		let polls = 0;
		start([{ hang: true }], { poll: () => void polls++ });
		await drain();
		await advance(60_000);
		expect(polls).toBe(1);
		await advance(120_000);
		expect(polls).toBe(3);
	});

	it("a poll that throws does not take the stream down", async () => {
		const { calls } = start([{ hang: true }], {
			idleMs: 600_000,
			poll: () => {
				throw new Error("boom");
			},
		});
		await drain();
		await advance(60_000);
		expect(calls).toHaveLength(1);
	});

	it("close stops reading, reconnecting and polling", async () => {
		let polls = 0;
		const { calls, stream, states } = start([{ fail: true }], { poll: () => void polls++ });
		await drain();
		stream.close();
		await advance(300_000);
		expect(calls).toHaveLength(1);
		expect(polls).toBe(0);
		expect(states.at(-1)).toBe("closed");
	});
});

describe("createEventStream: back to the foreground (#2335)", () => {
	/** A page with `document` and `window` listeners, as far as the stream reads them. */
	const page = () => {
		const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
		const listeners = new Map<string, EventListener>();
		globals.stub("document", doc);
		globals.stub("window", {});
		globals.stub(
			"addEventListener",
			(t: string, fn: EventListener, { signal }: AddEventListenerOptions) => {
				listeners.set(t, fn);
				signal?.addEventListener("abort", () => listeners.delete(t));
			}
		);
		return {
			listeners,
			visible: (state = "visible") => {
				doc.visibilityState = state;
				doc.dispatchEvent(new Event("visibilitychange"));
			},
			pageshow: () => listeners.get("pageshow")?.(new Event("pageshow")),
		};
	};
	const long = { baseDelayMs: 30_000, idleMs: 600_000 };

	it("a stream in backoff reconnects on visibility and on pageshow, with jitter", async () => {
		const { visible, pageshow } = page();
		const { calls } = start([{ fail: true }], { ...long, jitterMs: 1000, random: () => 0.5 });
		await drain();
		visible("hidden");
		await advance(500);
		expect(calls).toHaveLength(1);
		visible();
		await advance(499);
		expect(calls).toHaveLength(1);
		await advance(1);
		expect(calls).toHaveLength(2);
		pageshow();
		await advance(500);
		expect(calls).toHaveLength(3);
	});

	it("does not restart a live stream or one whose attempt is in flight", async () => {
		const { visible } = page();
		const live = start([{ hang: true }], long);
		await drain();
		visible();
		await advance(5000);
		expect(live.calls).toHaveLength(1);
		let requests = 0;
		const stuck = start([], {
			...long,
			fetch: (async () => {
				if (requests++) return new Promise<Response>(() => {});
				throw new TypeError("Failed to fetch");
			}) as unknown as typeof fetch,
		});
		await drain();
		await advance(30_000);
		expect(requests).toBe(2);
		expect(stuck.stream.state).toBe("reconnecting");
		visible();
		await advance(5000);
		expect(requests).toBe(2);
	});

	it("keeps the delay a polling server asked for", async () => {
		const { visible, pageshow } = page();
		const { calls, stream } = start([{ status: 503, headers: { "retry-after": "60" } }], long);
		await drain();
		visible();
		pageshow();
		await advance(59_999);
		expect(stream.state).toBe("polling");
		expect(calls).toHaveLength(1);
	});

	it("close removes the listeners", async () => {
		const { listeners, visible } = page();
		const { calls, stream } = start([{ fail: true }], long);
		await drain();
		stream.close();
		expect([...listeners.keys()]).toEqual([]);
		visible();
		await advance(5000);
		expect(calls).toHaveLength(1);
	});
});
