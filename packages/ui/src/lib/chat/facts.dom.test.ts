// Behaviour of `@ag-ui/client`'s `HttpAgent` the runtime has to live with (#2457).
import { describe, expect, it } from "bun:test";
import { createAgentChat } from "./chat.svelte.js";
import { until } from "./helpers.test.svelte.js";
import { emit, mockAgent, say } from "./testing/index.js";

describe("an agent object", () => {
	it("maps the HTTP status on its error to the same failure as a URL", async () => {
		const chat = createAgentChat({
			agent: {
				run: () => ({
					subscribe(observer: { error: (e: unknown) => void }) {
						observer.error(Object.assign(new Error("HTTP 409"), { status: 409, payload: {} }));
						return { unsubscribe() {} };
					},
				}),
			},
		});
		chat.send("q");
		await until(() => chat.error?.code === "run_in_progress");
		chat.destroy();
	});

	it("is cloned for each run, so two threads never share one instance", async () => {
		const used: unknown[] = [];
		const inner = mockAgent({ "*": [say("a")] });
		const agent = {
			run: inner.run,
			clone() {
				const copy = { run: inner.run };
				used.push(copy);
				return copy;
			},
		};
		const chat = createAgentChat({ agent });
		chat.send("one");
		chat.ask("two");
		await until(() => inner.inputs.length === 2 && chat.status === "ready");
		expect(new Set(used).size).toBe(2);
	});
});

describe("our own transport", () => {
	it("reads the headers again for every request", async () => {
		let token = 0;
		const seen: string[] = [];
		const chat = createAgentChat({
			agent: "/agent",
			headers: () => ({ authorization: `t${++token}` }),
			fetch: (async (_url: unknown, init: RequestInit) => {
				seen.push((init.headers as Record<string, string>).authorization ?? "");
				return new Response('data: {"type":"RUN_FINISHED"}\n\n');
			}) as typeof fetch,
		});
		for (const text of ["one", "two"]) {
			chat.send(text);
			await until(() => chat.status === "ready" && seen.length === chat.turns.length);
		}
		expect(seen).toEqual(["t1", "t2"]);
	});
});

describe("events that are not messages", () => {
	it("keeps subagent names through a reload", async () => {
		const chat = createAgentChat({
			agent: mockAgent({
				"*": [
					emit({ type: "SUBAGENT_STARTED", subagentRunId: "s", name: "research" }),
					emit({
						type: "TEXT_MESSAGE_CHUNK",
						messageId: "m",
						delta: "deep",
						subagentRunId: "s",
					}),
				],
			}),
		});
		chat.send("q");
		await until(() => chat.status === "ready");
		const saved = JSON.parse(JSON.stringify(chat.snapshot()));
		const again = createAgentChat({ agent: mockAgent({}) });
		again.restore(saved);
		expect(again.turns[0]?.parts.find((p) => p.kind === "subagent")).toMatchObject({
			name: "research",
		});
	});
});
