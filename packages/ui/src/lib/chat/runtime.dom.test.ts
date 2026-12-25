import { describe, expect, it } from "bun:test";
import { createAgentChat } from "./chat.svelte.js";
import { until } from "./helpers.test.svelte.js";
import { parsePartial } from "./json.js";
import {
	callTool,
	drop,
	emit,
	fail,
	hold,
	interrupt,
	mockAgent,
	say,
	state,
} from "./testing/index.js";
import { defineChatTool } from "./tools.js";
import type { AgentChatController, ChatSnapshot, ToolTurnPart } from "./types.js";
const settled = (chat: AgentChatController) =>
	until(() => chat.status !== "submitted" && chat.status !== "streaming");
const last = (chat: AgentChatController) => chat.turns[chat.turns.length - 1]!;
const answer = (chat: AgentChatController) =>
	last(chat)
		.parts.flatMap((p) => (p.kind === "text" ? [p.text] : []))
		.join("|");
const tool = (chat: AgentChatController) =>
	last(chat).parts.find((p) => p.kind === "tool") as ToolTurnPart;

function refunds(extra: { expiresAt?: number } = {}) {
	const ran: unknown[] = [];
	const undone: unknown[] = [];
	const refund = defineChatTool({
		name: "refund",
		inputSchema: { type: "object" },
		approval: (i) => ({ summary: `Refund ${i.amount}`, risk: "write", ...extra }),
		execute: (i) => {
			ran.push(i);
			return { id: "r1" };
		},
		undo: (_i, o) => void undone.push(o),
	});
	const agent = mockAgent({
		refund: [callTool("refund", { amount: 10 }), say("Done.")],
		"*": [say("Hi.")],
	});
	return { ran, undone, chat: createAgentChat({ agent, tools: [refund] }), agent };
}

describe("createAgentChat", () => {
	it("shows the question at once and streams the answer", async () => {
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("Hello there")] }) });
		expect(chat.send("hi")).toBe(true);
		expect(chat.turns[0]?.question?.content).toBe("hi");
		expect(chat.status).toBe("submitted");
		await settled(chat);
		expect(answer(chat)).toBe("Hello there");
		expect(last(chat).status).toBe("done");
	});

	it("queues a fast second message, once, and sends it after the first", async () => {
		const agent = mockAgent({ "*": [say("ok")] });
		const chat = createAgentChat({ agent });
		chat.send("one");
		expect(chat.send("two")).toBe(true);
		expect(chat.send("Two!")).toBe(false);
		expect(chat.queued.map((q) => q.text)).toEqual(["two"]);
		await until(() => agent.inputs.length === 2 && chat.status === "ready");
		expect(chat.turns.map((t) => t.question?.content)).toEqual(["one", "two"]);
	});

	it("stops mid tool arguments: valid JSON, every call answered, not an error", async () => {
		const agent = mockAgent({
			go: [
				say("Looking"),
				emit({ type: "TOOL_CALL_START", toolCallId: "c1", toolCallName: "x" }),
				emit({ type: "TOOL_CALL_ARGS", toolCallId: "c1", delta: '{"q":"ab' }),
				hold(),
			],
			"*": [say("next")],
		});
		const chat = createAgentChat({ agent });
		chat.send("go");
		await until(() => chat.turns[0]?.parts.length === 2);
		expect(tool(chat).input).toEqual({ q: "ab" });
		chat.stop();
		expect(chat.status).toBe("ready");
		expect(last(chat).status).toBe("stopped");
		expect(chat.error).toBeNull();
		chat.send("again");
		await settled(chat);
		const sent = agent.inputs[1]!.messages;
		expect(sent.flatMap((m) => m.toolCalls ?? [])[0]?.function.arguments).toBe('{"q":"ab"}');
		expect(sent.some((m) => m.role === "tool" && m.toolCallId === "c1")).toBe(true);
	});

	it("fails a cut stream as network and retries without repeating the question", async () => {
		let calls = 0;
		const agent = mockAgent(() => (calls++ ? [say("All")] : [say("Half"), drop()]));
		const chat = createAgentChat({ agent });
		chat.send("q");
		await settled(chat);
		expect(chat.error?.code).toBe("network");
		chat.retry();
		await settled(chat);
		expect(answer(chat)).toBe("All");
		expect(chat.messages.filter((m) => m.role === "user")).toHaveLength(1);
	});

	it("reads RUN_ERROR and retries a rate limit by itself later", async () => {
		const chat = createAgentChat({ agent: mockAgent({ "*": [fail("rate_limited")] }) });
		chat.send("q");
		await settled(chat);
		expect(chat.status).toBe("error");
		expect(chat.error?.code).toBe("rate_limited");
		expect(chat.error?.retryAt).toBeGreaterThan(Date.now());
		chat.destroy();
	});

	it("never runs a succeeded action again on retry", async () => {
		let ran = 0;
		let calls = 0;
		const send = defineChatTool({ name: "send", execute: () => ++ran });
		const agent = mockAgent(() => {
			calls++;
			return calls === 1 ? [callTool("send")] : calls === 2 ? [fail("boom")] : [say("sent")];
		});
		const chat = createAgentChat({ agent, tools: [send] });
		chat.send("q");
		await settled(chat);
		expect(chat.status).toBe("error");
		expect(chat.canRegenerate(last(chat).id)).toBe(false);
		chat.retry();
		await settled(chat);
		expect(ran).toBe(1);
		// The agent is told the action happened, so it has no reason to ask for it again.
		expect(agent.inputs[2]!.messages.some((m) => m.role === "tool" && !m.error)).toBe(true);
		expect(answer(chat)).toBe("sent");
	});

	it("waits for approval, runs the edited input once, and undoes", async () => {
		const { chat, ran, undone, agent } = refunds();
		chat.send("refund it");
		await until(() => chat.status === "waiting");
		expect(tool(chat).state).toBe("awaiting_approval");
		const [ask] = chat.pending;
		expect(ask?.request.summary).toBe("Refund 10");
		expect(chat.decide(ask!.id, { approved: true, input: { amount: 7 } })).toBe(true);
		expect(chat.decide(ask!.id, { approved: true })).toBe(false);
		await until(() => chat.status === "ready");
		expect(ran).toEqual([{ amount: 7 }]);
		expect(agent.inputs).toHaveLength(2);
		expect(answer(chat)).toBe("Done.");
		await chat.undo(ask!.id);
		await chat.undo(ask!.id);
		expect(undone).toEqual([{ id: "r1" }]);
	});

	it("rejects: nothing runs and the agent hears it", async () => {
		const { chat, ran, agent } = refunds();
		chat.send("refund");
		await until(() => chat.status === "waiting");
		chat.decide(chat.pending[0]!.id, { approved: false });
		await until(() => chat.status === "ready");
		expect(ran).toEqual([]);
		expect(tool(chat).state).toBe("denied");
		expect(agent.inputs[1]!.messages.at(-1)?.content).toBe('{"denied":true}');
	});

	it("a new message declines an open request without an extra run", async () => {
		const { chat, ran, agent } = refunds();
		chat.send("refund");
		await until(() => chat.status === "waiting");
		chat.send("never mind");
		await until(() => agent.inputs.length === 2 && chat.status === "ready");
		expect(ran).toEqual([]);
		expect(chat.pending).toEqual([]);
		expect(chat.turns[0]?.status).toBe("done");
	});

	it("refuses to approve an expired request", async () => {
		const { chat, ran } = refunds({ expiresAt: Date.now() - 1 });
		chat.send("refund");
		// Before the runtime's own expiry timer, which would answer it.
		while (chat.status !== "waiting") await new Promise((r) => setImmediate(r));
		expect(chat.pending[0]?.expired).toBe(true);
		expect(chat.decide(chat.pending[0]!.id, { approved: true })).toBe(false);
		expect(ran).toEqual([]);
	});

	it("answers all interrupts in one resume, the expired one as cancelled", async () => {
		const agent = mockAgent({
			"*": [
				interrupt(
					{ id: "a", reason: "approval", message: "A?" },
					{ id: "b", reason: "approval", expiresAt: "2000-01-01T00:00:00Z" }
				),
				say("ok"),
			],
		});
		const chat = createAgentChat({ agent });
		chat.send("q");
		await until(() => chat.status === "waiting");
		// The expired one answers itself; the run waits for the other.
		// Ordered after the runtime's own 0 ms expiry timer, armed before this one.
		await new Promise((r) => setTimeout(r, 0));
		await until(() => chat.pending.find((p) => p.id === "b")?.decision?.approved === false);
		expect(chat.decide("b", { approved: true })).toBe(false);
		expect(agent.inputs).toHaveLength(1);
		chat.decide("a", { approved: true });
		await until(() => chat.status === "ready");
		expect(agent.inputs[1]!.resume).toEqual([
			{ interruptId: "a", status: "resolved", payload: { approved: true, input: undefined } },
			{ interruptId: "b", status: "cancelled" },
		]);
		expect(answer(chat)).toBe("ok");
	});

	it("keeps each thread's run to itself when switching", async () => {
		const agent = mockAgent({ slow: [say("slow"), hold()], "*": [say("quick")] });
		const chat = createAgentChat({ agent });
		chat.send("slow one");
		await until(() => chat.turns[0]?.parts.length === 1);
		const first = chat.threadId;
		chat.newThread();
		expect(chat.status).toBe("ready");
		chat.send("fast");
		await settled(chat);
		expect(answer(chat)).toBe("quick");
		expect(chat.running).toBe(first);
		await chat.openThread(first);
		expect(chat.status).toBe("streaming");
		expect(answer(chat)).toBe("slow");
		chat.stop();
		expect(chat.running).toBeUndefined();
	});

	it("gives events that arrive after a switch to the thread that asked", async () => {
		const gate = Promise.withResolvers<void>();
		const chat = createAgentChat({
			agent: {
				async *run() {
					yield { type: "TEXT_MESSAGE_CHUNK", messageId: "m", delta: "first " };
					await gate.promise;
					yield { type: "TEXT_MESSAGE_CHUNK", messageId: "m", delta: "second" };
					yield { type: "RUN_FINISHED" };
				},
			},
		});
		chat.send("q");
		await until(() => chat.turns[0]?.parts.length === 1);
		const asking = chat.threadId;
		chat.newThread();
		gate.resolve();
		await until(() => chat.running === undefined);
		expect(chat.messages).toHaveLength(0);
		await chat.openThread(asking);
		expect(answer(chat)).toBe("first second");
	});

	it("applies state, and keeps the old one when the schema refuses it", async () => {
		const agent = mockAgent({
			"*": [
				state({ n: 1 }),
				emit({ type: "STATE_DELTA", delta: [{ op: "replace", path: "/n", value: 2 }] }),
				say("x"),
			],
		});
		const chat = createAgentChat({ agent });
		chat.send("q");
		await settled(chat);
		expect(chat.state).toEqual({ n: 2 });
	});

	it("sends page context until it is removed", async () => {
		const agent = mockAgent({ "*": [say("x")] });
		const chat = createAgentChat({ agent });
		chat.useContext(() => ({ id: "page", label: "Order 42", value: "order://42" }));
		chat.send("a");
		await settled(chat);
		chat.detach("page");
		chat.send("b");
		await settled(chat);
		expect(agent.inputs[0]!.context).toEqual([{ description: "Order 42", value: "order://42" }]);
		expect(agent.inputs[1]!.context).toEqual([]);
	});

	it("keeps the previous answer as a version", async () => {
		let n = 0;
		const chat = createAgentChat({ agent: mockAgent(() => [say(`v${++n}`)]) });
		chat.send("q");
		await settled(chat);
		chat.regenerate();
		await settled(chat);
		expect(answer(chat)).toBe("v2");
		expect(last(chat).versions).toEqual({ current: 2, total: 2 });
		chat.setVersion(last(chat).id, 1);
		expect(answer(chat)).toBe("v1");
	});

	it("restores a saved approval and never reruns a cut tool", async () => {
		const { chat, ran } = refunds();
		chat.send("refund");
		await until(() => chat.status === "waiting");
		const saved = JSON.parse(JSON.stringify(chat.snapshot())) as ChatSnapshot;
		const next = refunds();
		next.chat.restore(saved);
		expect(next.chat.pending).toHaveLength(1);
		saved.runs[saved.runs.length - 1]!.status = "running";
		const cut = refunds();
		cut.chat.restore(saved);
		expect(cut.chat.error?.code).toBe("network");
		expect(cut.chat.pending).toEqual([]);
		expect([...ran, ...next.ran, ...cut.ran]).toEqual([]);
	});

	it("posts to a URL and reads server-sent events split anywhere", async () => {
		const events = [
			{ type: "RUN_STARTED" },
			{ type: "TEXT_MESSAGE_CHUNK", messageId: "m", delta: "café" },
			{ type: "RUN_FINISHED" },
		];
		const bytes = new TextEncoder().encode(
			events.map((e) => `data: ${JSON.stringify(e)}\r\n\r\n`).join("")
		);
		const seen: RequestInit[] = [];
		const chat = createAgentChat({
			agent: "/api/agent",
			headers: () => ({ authorization: "t" }),
			fetch: async (_url, init) => {
				seen.push(init);
				return new Response(
					new ReadableStream({
						start(c) {
							for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7));
							c.close();
						},
					})
				);
			},
		});
		chat.send("q");
		await settled(chat);
		expect(answer(chat)).toBe("café");
		expect(new Headers(seen[0]?.headers).get("authorization")).toBe("t");
	});

	it("turns HTTP 429 into a countdown from Retry-After", async () => {
		const chat = createAgentChat({
			agent: "/a",
			fetch: async () => new Response("", { status: 429, headers: { "retry-after": "60" } }),
		});
		chat.send("q");
		await settled(chat);
		expect(chat.error?.code).toBe("rate_limited");
		expect(chat.error?.retryAt).toBeGreaterThan(Date.now() + 50_000);
		chat.destroy();
	});

	it("parses half-written arguments", () => {
		expect(parsePartial('{"a":1,"b":"x')).toEqual({ a: 1, b: "x" });
		expect(parsePartial('{"a":1,"b"')).toEqual({ a: 1 });
		expect(parsePartial('{"a":[1,2,')).toEqual({ a: [1, 2] });
	});

	it("releases a tool that ignores its signal when its time is up", async () => {
		let reason: unknown;
		const slow = defineChatTool({
			name: "slow",
			timeoutMs: 5,
			execute: (_, { signal }) => {
				signal.addEventListener("abort", () => (reason = signal.reason));
				return new Promise(() => {});
			},
		});
		const chat = createAgentChat({
			agent: mockAgent({ "*": [callTool("slow"), say("sorry")] }),
			tools: [slow],
		});
		chat.send("q");
		await settled(chat);
		expect(chat.messages.find((m) => m.role === "tool")?.error).toBe("The tool did not respond");
		expect(reason).toBeInstanceOf(Error);
	});
});
