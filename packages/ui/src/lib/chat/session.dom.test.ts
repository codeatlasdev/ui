// One person's conversation never reaches the next one on the same device (`startSession` / `endSession`).
import { afterEach, describe, expect, it } from "bun:test";
import { endSession, SESSION_KEY, startSession } from "../state/index.js";
import { onAgentRequest, openAgent } from "./ask.js";
import { createAgentChat } from "./chat.svelte.js";
import { until } from "./helpers.test.svelte.js";
import { callTool, hold, mockAgent, say } from "./testing/index.js";
import { defineChatTool } from "./tools.js";
import type { ChatHistory, ChatSnapshot, StandardSchema } from "./types.js";

afterEach(() => endSession());

function memory() {
	const saved: ChatSnapshot[] = [];
	const history: ChatHistory = {
		key: "support",
		list: async () => [],
		load: async () => null,
		save: async (s) => void saved.push(s),
	};
	return { saved, history };
}

describe("a chat and the signed-in person", () => {
	it("is empty for the next person, and stays for the same one", async () => {
		startSession("ana");
		const { history } = memory();
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("Ana's balance")] }), history });
		chat.send("my balance");
		await until(() => chat.status === "ready" && chat.turns.length === 1);
		startSession("ana");
		expect(chat.turns.length).toBe(1);
		const thread = chat.threadId;
		endSession();
		startSession("bia");
		expect(chat.turns).toEqual([]);
		expect(chat.threadId).not.toBe(thread);
		chat.destroy();
	});

	it("does not save a run cut by the sign-out", async () => {
		startSession("ana");
		const { history, saved } = memory();
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("half"), hold()] }), history });
		chat.send("q");
		await until(() => chat.turns.length === 1);
		saved.length = 0;
		endSession();
		await new Promise((r) => requestAnimationFrame(r));
		expect(saved).toEqual([]);
		chat.destroy();
	});

	it("keeps what an anonymous visitor asked when they sign in", async () => {
		const { history } = memory();
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("hi")] }), history });
		chat.send("q");
		await until(() => chat.status === "ready" && chat.turns.length === 1);
		startSession("ana");
		expect(chat.turns.length).toBe(1);
		chat.destroy();
	});

	it("does not hand a waiting question to the next person", () => {
		startSession("ana");
		openAgent({ prompt: "cancel Ana's order" });
		endSession();
		startSession("bia");
		const got: unknown[] = [];
		onAgentRequest((r) => got.push(r))();
		expect(got).toEqual([]);
		openAgent({ prompt: "mine" });
		onAgentRequest((r) => got.push(r.prompt))();
		expect(got).toEqual(["mine"]);
	});

	/** What another tab's `startSession` does to this one: the shared storage changes, then the event arrives. */
	const elsewhere = (user: string | null, tell = true) => {
		if (user === null) localStorage.removeItem(SESSION_KEY);
		else localStorage.setItem(SESSION_KEY, JSON.stringify({ u: user, at: Date.now() }));
		if (tell) window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));
	};

	it("is emptied when another tab signs somebody else in", async () => {
		startSession("ana");
		const { history } = memory();
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("Ana's")] }), history });
		chat.send("q");
		await until(() => chat.status === "ready" && chat.turns.length === 1);
		elsewhere("bia");
		expect(chat.turns).toEqual([]);
		chat.destroy();
	});

	it("sends and saves nothing of the last person before this tab is told", async () => {
		startSession("ana");
		const { history, saved } = memory();
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("ok")] }), history });
		chat.send("Ana's debt");
		await until(() => chat.status === "ready" && chat.turns.length === 1);
		saved.length = 0;
		elsewhere("bia", false);
		chat.rate(chat.turns[0]?.id ?? "", "up");
		chat.send("hello");
		await until(() => chat.status === "ready" && chat.turns.length === 1);
		expect(JSON.stringify(saved)).not.toContain("Ana's debt");
		expect(saved.length).toBeGreaterThan(0);
		chat.destroy();
	});

	it("never shows a list that was asked for by the person before", async () => {
		startSession("ana");
		const slow = Promise.withResolvers<{ id: string; title: string }[]>();
		let asked = 0;
		const history: ChatHistory = {
			list: () => (asked++ ? Promise.resolve([]) : slow.promise),
			load: async () => null,
		};
		const chat = createAgentChat({ agent: mockAgent({}), history });
		startSession("bia");
		slow.resolve([{ id: "a", title: "Ana's debt" }]);
		await new Promise((r) => requestAnimationFrame(r));
		expect(chat.threads).toEqual([]);
		chat.destroy();
	});

	it("does not resume the run of a person who left while it was loading", async () => {
		startSession("ana");
		const slow = Promise.withResolvers<ChatSnapshot>();
		let runs = 0;
		const chat = createAgentChat({
			agent: {
				run(...args) {
					runs++;
					return mockAgent({}).run(...args);
				},
			},
			threadId: "t",
			resumeUrl: () => "/resume",
			history: { list: async () => [], load: () => slow.promise },
		});
		startSession("bia");
		slow.resolve({
			threadId: "t",
			messages: [{ id: "m", role: "user", content: "Ana's" }],
			state: {},
			runs: [
				{
					runId: "r",
					questionId: "m",
					status: "running",
					startedAt: 1,
					steps: [],
					subagents: {},
					usage: [],
				},
			],
			interrupts: [],
		} as unknown as ChatSnapshot);
		await new Promise((r) => requestAnimationFrame(r));
		expect([runs, chat.turns.length]).toEqual([0, 0]);
		chat.destroy();
	});

	/** One tool that needs a yes, runs, and can be undone. */
	const payer = (ran: string[], schema?: () => unknown) =>
		defineChatTool({
			name: "pay",
			description: "d",
			inputSchema: {
				"~standard": {
					version: 1,
					vendor: "t",
					jsonSchema: { input: () => ({ type: "object" }) },
					validate: async (value: unknown) => (await schema?.(), { value }),
				},
			} as unknown as StandardSchema,
			execute: () => void ran.push("pay"),
			undo: () => void ran.push("undo"),
		});

	it("runs no tool of a person who left while its arguments were checked", async () => {
		startSession("ana");
		const ran: string[] = [];
		const checking = Promise.withResolvers<void>();
		let asked = false;
		const chat = createAgentChat({
			agent: mockAgent({ "*": [callTool("pay", { to: "x" }), say("paid")] }),
			tools: [payer(ran, () => ((asked = true), checking.promise))],
		});
		chat.send("pay");
		await until(() => asked);
		elsewhere("bia", false);
		checking.resolve();
		await new Promise((r) => requestAnimationFrame(r));
		expect(ran).toEqual([]);
		chat.destroy();
	});

	it("undoes nothing of a person who left", async () => {
		startSession("ana");
		const ran: string[] = [];
		const chat = createAgentChat({
			agent: mockAgent({ "*": [callTool("pay", { to: "x" }), say("paid")] }),
			tools: [payer(ran)],
		});
		chat.send("pay");
		await until(() => ran.length === 1 && chat.status === "ready");
		const id = chat.messages.flatMap((m) => m.toolCalls ?? [])[0]?.id ?? "";
		expect(chat.canUndo(id)).toBeDefined();
		elsewhere("bia", false);
		await chat.undo(id);
		expect(ran).toEqual(["pay"]);
		chat.destroy();
	});
});
