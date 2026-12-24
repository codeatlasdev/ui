import { describe, expect, it } from "bun:test";
import { createAgentChat } from "./chat.svelte.js";
import { activity, emit, fail, hold, interrupt, mockAgent, say, state } from "./testing/index.js";
import { toTurns } from "./turns.js";
import type { AgentChatController, ChatHistory, ChatSnapshot, ContentPart } from "./types.js";

async function until(check: () => boolean) {
	// Macrotask turns, not wall-clock time: the mock agent has no timers.
	for (let i = 0; i < 400 && !check(); i++) await new Promise((r) => setImmediate(r));
	expect(check()).toBe(true);
}
const ready = (chat: AgentChatController) => until(() => chat.status === "ready");

function memory(rows = new Map<string, string>()) {
	const history: ChatHistory = {
		list: async () => [...rows.keys()].map((id) => ({ id, title: id })),
		load: async (id) => JSON.parse(rows.get(id) ?? "null") as ChatSnapshot | null,
		save: async (s) => void rows.set(s.threadId, JSON.stringify(s)),
		remove: async (id) => void rows.delete(id),
	};
	return { rows, history };
}

describe("history and reload", () => {
	it("restores a thread with its state after a reload", async () => {
		const { history } = memory();
		const agent = mockAgent({ "*": [state({ n: 1 }), say("kept")] });
		const first = createAgentChat({ agent, history, threadId: "t" });
		first.send("q");
		await ready(first);
		const second = createAgentChat({ agent, history, threadId: "t" });
		await until(() => second.turns.length === 1);
		expect(second.state).toEqual({ n: 1 });
		expect(second.turns[0]?.parts).toMatchObject([{ kind: "text", text: "kept" }]);
	});

	it("never wipes a turn started while history loads", async () => {
		const slow = Promise.withResolvers<ChatSnapshot>();
		const chat = createAgentChat({
			agent: mockAgent({ "*": [say("new")] }),
			threadId: "t",
			history: { list: async () => [], load: () => slow.promise },
		});
		chat.send("now");
		slow.resolve({
			threadId: "t",
			messages: [{ id: "old", role: "user", content: "before" }],
			state: {},
			runs: [],
			interrupts: [],
		});
		await until(() => chat.turns.length === 2 && chat.status === "ready");
		expect(chat.turns.map((t) => t.question?.content)).toEqual(["before", "now"]);
	});

	it("does not save a removed running thread back", async () => {
		const { history, rows } = memory();
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("a"), hold()] }), history });
		chat.send("q");
		await until(() => rows.size === 1 && chat.status === "streaming");
		await chat.removeThread(chat.threadId);
		expect(rows.size).toBe(0);
		expect(chat.running).toBeUndefined();
	});
});

describe("untrusted and resumed input", () => {
	it("sends the resume again when the resumed run failed", async () => {
		let calls = 0;
		const agent = mockAgent(() => {
			calls++;
			if (calls === 1) return [interrupt({ id: "a", reason: "approval" })];
			return calls === 2 ? [fail("boom")] : [say("ok")];
		});
		const chat = createAgentChat({ agent });
		chat.send("q");
		await until(() => chat.status === "waiting");
		chat.decide("a", { approved: true });
		await until(() => chat.status === "error");
		chat.retry();
		await ready(chat);
		expect(agent.inputs[2]?.resume).toEqual(agent.inputs[1]?.resume);
	});

	it("keeps the old state when the schema refuses the new one", async () => {
		const errors: string[] = [];
		const chat = createAgentChat({
			agent: mockAgent({ "*": [state({ n: "x" })] }),
			initialState: { n: 0 },
			onerror: (e) => errors.push(e.message ?? ""),
			stateSchema: {
				"~standard": {
					validate: (v) =>
						typeof (v as { n: unknown }).n === "number"
							? { value: v }
							: { issues: [{ message: "n" }] },
				},
			},
		});
		chat.send("q");
		await ready(chat);
		expect(chat.state).toEqual({ n: 0 });
		expect(errors).toEqual(["n"]);
	});

	it("ignores ids and paths that name a prototype", async () => {
		const chat = createAgentChat({
			agent: mockAgent({
				"*": [emit({ type: "SUBAGENT_FINISHED", subagentRunId: "constructor" }), say("x")],
			}),
		});
		chat.send("q");
		await ready(chat);
		expect((Object as unknown as { status?: string }).status).toBeUndefined();
		const bad = createAgentChat({
			agent: mockAgent({
				"*": [
					emit({
						type: "STATE_DELTA",
						delta: [{ op: "add", path: "/__proto__/x", value: 1 }],
					}),
				],
			}),
		});
		bad.send("q");
		await until(() => bad.status === "error");
		expect(({} as { x?: number }).x).toBeUndefined();
	});

	it("nests subagents and keeps activities out of what the agent receives", async () => {
		const sub = (id: string, parent?: string) =>
			emit({
				type: "SUBAGENT_STARTED",
				subagentRunId: id,
				name: id,
				parentSubagentRunId: parent,
			});
		const text = (id: string, run: string) =>
			emit({ type: "TEXT_MESSAGE_CHUNK", messageId: id, delta: id, subagentRunId: run });
		const agent = mockAgent({
			"*": [sub("a"), sub("b", "a"), text("m1", "a"), text("m2", "b"), activity("p", {})],
		});
		const chat = createAgentChat({ agent });
		chat.send("q");
		await ready(chat);
		const [turn] = toTurns({ messages: chat.messages, runs: chat.snapshot().runs });
		expect(turn?.parts[0]).toMatchObject({
			kind: "subagent",
			name: "a",
			parts: [
				{ kind: "text", text: "m1" },
				{ kind: "subagent", name: "b" },
			],
		});
		chat.send("again");
		await ready(chat);
		expect(agent.inputs[1]?.messages.some((m) => m.role === "activity")).toBe(false);
	});

	it("sends files as content parts and edits a question as a version", async () => {
		const agent = mockAgent({ "*": [say("seen")] });
		const chat = createAgentChat({ agent });
		chat.send({ text: "look", files: [new File(["hi"], "a.txt", { type: "text/plain" })] });
		await ready(chat);
		const parts = agent.inputs[0]?.messages[0]?.content as ContentPart[];
		expect(parts).toEqual([
			{ type: "text", text: "look" },
			{
				type: "document",
				source: { type: "data", value: "aGk=", mimeType: "text/plain" },
				metadata: { name: "a.txt" },
			},
		]);
		chat.edit(chat.turns[0]!.id, "changed");
		await ready(chat);
		expect(chat.turns[0]?.question?.content).toBe("changed");
		expect(chat.turns[0]?.versions).toEqual({ current: 2, total: 2 });
	});
});

describe("an observable agent, as HttpAgent is", () => {
	const events = [
		{ type: "RUN_STARTED" },
		{ type: "TEXT_MESSAGE_CHUNK", messageId: "m", delta: "hi" },
		{ type: "RUN_FINISHED" },
	];

	it("is read to the end, and unsubscribed on Stop", async () => {
		let closed = 0;
		let done = true;
		const chat = createAgentChat({
			agent: {
				run: () => ({
					subscribe(observer) {
						for (const e of done ? events : events.slice(0, 2))
							observer.next(done ? e : { ...e, messageId: "m2" });
						if (done) observer.complete();
						return { unsubscribe: () => void closed++ };
					},
				}),
			},
		});
		chat.send("q");
		await ready(chat);
		expect(chat.turns[0]?.parts).toMatchObject([{ kind: "text", text: "hi" }]);
		done = false;
		chat.send("again");
		await until(() => chat.turns[1]?.parts.length === 1);
		chat.stop();
		await until(() => closed === 2);
		expect(chat.turns[1]?.status).toBe("stopped");
	});
});
