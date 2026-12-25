// What was under way when the person changed: an upload, a queue, a session that expired or cannot be stored.
import { afterEach, describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { endSession, restoreUser, SESSION_KEY, startSession } from "../state/index.js";
import { signedIn } from "../state/storage.js";
import AgentWindow from "./AgentWindow.svelte";
import { createAgentChat } from "./chat.svelte.js";
import { inEffect, until } from "./helpers.test.svelte.js";
import { hold, mockAgent, say } from "./testing/index.js";
import type { ChatSnapshot } from "./types.js";

afterEach(() => endSession());

const frame = () => new Promise((r) => requestAnimationFrame(r));
const snapshot = (threadId: string, content: string): ChatSnapshot => ({
	threadId,
	messages: [{ id: content, role: "user", content }],
	state: {},
	runs: [],
	interrupts: [],
});
/** Another tab signed `user` in, and this one was not told yet. */
const quietly = (user: string) =>
	localStorage.setItem(SESSION_KEY, JSON.stringify({ u: user, at: Date.now() + 1 }));

describe("a person who leaves in the middle", () => {
	it("sends no question whose file was still uploading", async () => {
		startSession("ana");
		const upload = Promise.withResolvers<{ url: string }>();
		let runs = 0;
		const chat = createAgentChat({
			agent: {
				run(...args) {
					runs++;
					return mockAgent({}).run(...args);
				},
			},
			attachments: { upload: () => upload.promise },
		});
		chat.send({ text: "Ana's file", files: [new File(["x"], "a.txt")] });
		await until(() => chat.uploading !== null);
		startSession("bia");
		upload.resolve({ url: "u" });
		await frame();
		await frame();
		expect(runs).toBe(0);
		chat.destroy();
	});

	it("sends nothing written on the last person's screen", () => {
		startSession("ana");
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("ok")] }) });
		quietly("bia");
		expect(chat.send("Ana's draft")).toBe(false);
		expect(chat.turns).toEqual([]);
		quietly("caio");
		expect(chat.turnsOf(chat.ask("Bia's question"))).toEqual([]);
		chat.destroy();
	});

	it("is emptied by the touch, before what it presses", async () => {
		startSession("ana");
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("ok")] }) });
		chat.send("Ana's");
		await until(() => chat.status === "ready" && chat.turns.length === 1);
		quietly("bia");
		let seen = -1;
		const button = document.body.appendChild(document.createElement("button"));
		button.addEventListener("click", () => (seen = chat.turns.length));
		// As assistive technology presses it: no pointer, no key.
		button.click();
		expect(seen).toBe(0);
		chat.destroy();
	});

	it("reads no run of theirs again in a thread with the same id", async () => {
		startSession("ana");
		const slow = Promise.withResolvers<ChatSnapshot>();
		const asked: string[] = [];
		const chat = createAgentChat({
			agent: "/agent",
			fetch: (async (url: string) => {
				asked.push(url);
				return new Response("");
			}) as unknown as typeof fetch,
			threadId: "t",
			resumeUrl: () => "/resume",
			history: { list: async () => [], load: () => slow.promise },
		});
		startSession("bia");
		chat.restore(snapshot("t", "Bia's"));
		const run = { runId: "r", questionId: "Ana's", status: "running", startedAt: 1 };
		slow.resolve({
			...snapshot("t", "Ana's"),
			runs: [{ ...run, steps: [], subagents: {}, usage: [] }],
		} as ChatSnapshot);
		await frame();
		expect([asked, chat.turns.length]).toEqual([[], 1]);
		chat.destroy();
	});

	it("says nothing about the last person's answer on the closed window", async () => {
		startSession("ana");
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("half"), hold()] }) });
		const { container } = render(AgentWindow, { chat, title: "Help" });
		chat.send("q");
		await until(() => chat.status === "streaming");
		flushSync();
		startSession("bia");
		flushSync();
		expect(container.ownerDocument.querySelector(".ca-agent-launcher__badge")).toBeNull();
	});
});

describe("who is signed in", () => {
	it("is nobody after restoreUser refused an old session", () => {
		localStorage.setItem(SESSION_KEY, JSON.stringify({ u: "ana", at: 1 }));
		expect(restoreUser()).toBeNull();
		expect(signedIn()).toBeUndefined();
		startSession("ana");
		expect(signedIn()).toBe("ana");
	});

	it("stays signed in here when another tab refuses the old session", async () => {
		localStorage.setItem(SESSION_KEY, JSON.stringify({ u: "ana", at: 1 }));
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("ok")] }) });
		chat.send("Ana's");
		await until(() => chat.status === "ready" && chat.turns.length === 1);
		const before = localStorage.getItem(SESSION_KEY);
		restoreUser();
		// What this tab is told is what was written: nothing.
		expect(localStorage.getItem(SESSION_KEY)).toBe(before);
		chat.destroy();
	});

	it("takes the last person's unsent question away with an old session", () => {
		localStorage.setItem("ca-ui.draft.agent:main", "Ana's debt");
		localStorage.setItem("ca-ui.draft.team", "kept");
		localStorage.setItem(SESSION_KEY, JSON.stringify({ u: "ana", at: 1 }));
		restoreUser();
		expect(localStorage.getItem("ca-ui.draft.agent:main")).toBeNull();
		expect(localStorage.getItem("ca-ui.draft.team")).toBe("kept");
		localStorage.clear();
	});

	it("is the one who signed in last where the storage is full", () => {
		startSession("ana");
		const own = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
		const real = localStorage;
		const full = {
			getItem: (key: string) => real.getItem(key),
			removeItem: (key: string) => real.removeItem(key),
			setItem() {
				throw new Error("full");
			},
		};
		Object.defineProperty(globalThis, "localStorage", { configurable: true, value: full });
		try {
			startSession("bia");
			expect(signedIn()).toBe("bia");
		} finally {
			if (own) Object.defineProperty(globalThis, "localStorage", own);
		}
	});

	it("is known where the storage is blocked", async () => {
		const own = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
		Object.defineProperty(globalThis, "localStorage", {
			configurable: true,
			get() {
				throw new Error("blocked");
			},
		});
		try {
			startSession("ana");
			const chat = createAgentChat({ agent: mockAgent({ "*": [say("ok")] }) });
			chat.send("Ana's");
			await until(() => chat.status === "ready" && chat.turns.length === 1);
			endSession();
			startSession("bia");
			expect(chat.turns).toEqual([]);
			chat.destroy();
		} finally {
			if (own) Object.defineProperty(globalThis, "localStorage", own);
		}
	});

	it("does not come back when an app signs in from an effect", () => {
		const chat = createAgentChat({ agent: mockAgent({}) });
		let runs = 0;
		const stop = inEffect(() => {
			runs++;
			startSession("ana");
		});
		flushSync();
		endSession();
		flushSync();
		expect([runs, signedIn()]).toEqual([1, undefined]);
		stop();
		chat.destroy();
	});
});

describe("a queued question and onfinish", () => {
	it("answers both when the app asks something as an answer ends", async () => {
		let asked = false;
		const chat = createAgentChat({
			agent: mockAgent({ "*": [say("ok")] }),
			onfinish: () => {
				if (!asked) {
					asked = true;
					chat.send("summary");
				}
			},
		});
		chat.send("first");
		chat.send("second");
		await until(() => chat.turns.length === 3 && chat.status === "ready");
		expect(chat.turns.map((t) => [t.question?.content, t.status])).toEqual([
			["first", "done"],
			["summary", "done"],
			["second", "done"],
		]);
		chat.destroy();
	});
});
