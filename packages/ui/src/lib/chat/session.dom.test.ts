// One person's conversation never reaches the next one on the same device (`startSession` / `endSession`).
import { afterEach, describe, expect, it } from "bun:test";
import { endSession, startSession } from "../state/index.js";
import { onAgentRequest, openAgent } from "./ask.js";
import { createAgentChat } from "./chat.svelte.js";
import { until } from "./helpers.test.svelte.js";
import { hold, mockAgent, say } from "./testing/index.js";
import type { ChatHistory, ChatSnapshot } from "./types.js";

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
});
