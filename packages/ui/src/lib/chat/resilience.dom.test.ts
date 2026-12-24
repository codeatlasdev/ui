import { afterEach, describe, expect, it } from "bun:test";
import { registerAgentTools } from "../agent/tools.js";
import { createAgentChat } from "./chat.svelte.js";
import { localChatHistory } from "./history.js";
import { screenSummary } from "./screen.js";
import { citeSources } from "./sources.js";
import { emit, hold, interrupt, mockAgent, say } from "./testing/index.js";
import { defineChatTool } from "./tools.js";
import type { AgentChatController, ChatHistory, ChatSnapshot } from "./types.js";
import { nextShown } from "./view/pace.js";

async function until(check: () => boolean) {
	// Zero-delay timer turns, so the runtime's own 0 ms timers run too.
	for (let i = 0; i < 400 && !check(); i++) await new Promise((r) => setTimeout(r, 0));
	expect(check()).toBe(true);
}
const ready = (chat: AgentChatController) => until(() => chat.status === "ready");
const sse = (events: object[]) =>
	new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""));
const texts = (chat: AgentChatController) =>
	chat.turns.at(-1)?.parts.flatMap((p) => (p.kind === "text" ? [p.text] : []));
const online = (value: boolean) =>
	Object.defineProperty(navigator, "onLine", { value, configurable: true });

afterEach(() => {
	online(true);
	localStorage.clear();
});

describe("a bad network (#2459)", () => {
	it("keeps a message while offline and sends it when the network returns", async () => {
		const agent = mockAgent({ "*": [say("ok")] });
		const chat = createAgentChat({ agent });
		online(false);
		chat.send("later");
		expect(chat.queued.map((q) => q.text)).toEqual(["later"]);
		expect(agent.inputs).toHaveLength(0);
		online(true);
		window.dispatchEvent(new Event("online"));
		await until(() => agent.inputs.length === 1 && chat.status === "ready");
		expect(chat.queued).toEqual([]);
		chat.destroy();
	});

	it("waits on 409 and shows when it tries again", async () => {
		const chat = createAgentChat({
			agent: "/a",
			fetch: async () => new Response("", { status: 409, headers: { "retry-after": "30" } }),
		});
		chat.send("q");
		await until(() => chat.status === "error");
		expect(chat.error?.code).toBe("run_in_progress");
		expect(chat.error?.retryAt).toBeGreaterThan(Date.now() + 20_000);
		chat.destroy();
	});

	it("sends a waiting message by hand after Stop", async () => {
		const chat = createAgentChat({ agent: mockAgent({ one: [hold()], "*": [say("two")] }) });
		chat.send("one");
		chat.send("two");
		chat.stop();
		chat.sendQueued(chat.queued[0]!.id);
		await ready(chat);
		expect(texts(chat)).toEqual(["two"]);
	});

	it("reads a running answer again after a reload, without doubling it", async () => {
		const saved: ChatSnapshot = {
			threadId: "t",
			state: {},
			interrupts: [],
			messages: [
				{ id: "u", role: "user", content: "q" },
				{ id: "m", role: "assistant", content: "Hel" },
			],
			runs: [
				{
					runId: "r",
					questionId: "u",
					status: "running",
					startedAt: 1,
					from: 1,
					steps: [],
					subagents: {},
					usage: [],
				},
			],
		};
		const asked: string[] = [];
		const chat = createAgentChat({
			agent: "/a",
			threadId: "t",
			history: { list: async () => [], load: async () => saved },
			resumeUrl: (thread, run) => `/a/${thread}/${run}`,
			fetch: async (url, init) => {
				asked.push(`${init.method} ${url}`);
				return sse([
					{ type: "TEXT_MESSAGE_CHUNK", messageId: "m", delta: "Hello" },
					{ type: "RUN_FINISHED" },
				]);
			},
		});
		await until(() => chat.turns.length === 1 && chat.status === "ready");
		expect(asked).toEqual(["GET /a/t/r"]);
		expect(texts(chat)).toEqual(["Hello"]);
	});
});

describe("history (#2463)", () => {
	it("reopens the thread that was open, under the key of the history", async () => {
		const rows = new Map<string, ChatSnapshot>();
		const history: ChatHistory = {
			key: "app:user",
			list: async () => [],
			load: async (id) => rows.get(id) ?? null,
			save: async (s) => void rows.set(s.threadId, s),
		};
		const agent = mockAgent({ "*": [say("kept")] });
		const first = createAgentChat({ agent, history });
		first.send("q");
		await ready(first);
		const second = createAgentChat({ agent, history });
		expect(second.threadId).toBe(first.threadId);
		await until(() => second.turns.length === 1);
		second.newThread();
		expect(createAgentChat({ agent, history }).threadId).not.toBe(first.threadId);
	});

	it("names the local store so it can be remembered", () => {
		expect(localChatHistory("support").key).toBe("support");
	});

	it("tells the server before answering again and asks it for a version", async () => {
		const branched: string[] = [];
		let n = 0;
		const older: ChatSnapshot = {
			threadId: "t",
			state: {},
			interrupts: [],
			runs: [],
			messages: [
				{ id: "old", role: "user", content: "q" },
				{ id: "a", role: "assistant", content: "from the server" },
			],
			versions: { "": { list: [[], []], current: 0 } },
		};
		const chat = createAgentChat({
			agent: mockAgent(() => [say(`v${++n}`)]),
			history: {
				list: async () => [],
				load: async () => null,
				branch: async (_, id) => void branched.push(id),
				switchVersion: async () => older,
			},
		});
		chat.send("q");
		await ready(chat);
		const first = chat.turns[0]!.id;
		chat.regenerate();
		await ready(chat);
		expect(branched).toEqual([first]);
		chat.setVersion(chat.turns[0]!.id, 1);
		await until(() => texts(chat)?.[0] === "from the server");
	});
});

describe("approvals without a view (#2461)", () => {
	it("cancels an expired request by itself, and resumes", async () => {
		const agent = mockAgent({
			"*": [interrupt({ id: "a", reason: "r", expiresAt: "2000-01-01T00:00:00Z" }), say("ok")],
		});
		const chat = createAgentChat({ agent });
		chat.send("q");
		await until(() => agent.inputs.length === 2 && chat.status === "ready");
		expect(agent.inputs[1]!.resume).toEqual([{ interruptId: "a", status: "cancelled" }]);
	});
});

describe("sources (#2479)", () => {
	const list = [
		{ key: "doc", title: "Doc", url: "/d" },
		{ title: "Other", url: "/o" },
	];

	it("numbers markers, drops unknown and half ones, leaves code alone", () => {
		expect(citeSources("A [#doc] B [2] C [#nope] `[#doc]`", list)).toBe(
			"A [1](#ca-cite-1) B [2](#ca-cite-2) C `[#doc]`"
		);
		expect(citeSources("Total [#do", list, { streaming: true })).toBe("Total");
		expect(citeSources("Total [#doc](/d), [1](/x).", list, { link: false })).toBe(
			"Total, [1](/x)."
		);
	});

	it("collects what tools read and what the agent names, once each", async () => {
		const search = defineChatTool({
			name: "search",
			sources: (out: { key: string; title: string }[]) => out,
		});
		const agent = mockAgent({
			"*": [
				{ tool: "search", args: {}, result: [{ key: "a", title: "A" }] },
				{ tool: "search", args: {}, result: [{ key: "a", title: "A" }] },
				emit({ type: "CUSTOM", name: "sources", value: [{ title: "B" }, { nope: 1 }] }),
				say("x [#a]"),
			],
		});
		const chat = createAgentChat({ agent, tools: [search] });
		chat.send("q");
		await ready(chat);
		expect(chat.turns[0]?.sources?.map((s) => s.title)).toEqual(["A", "B"]);
	});
});

describe("pace, files, screen and WebMCP", () => {
	it("reveals at 70 characters a second at least, on whole words", () => {
		const full = "one two three four five six seven eight nine ten ".repeat(10);
		const shown = nextShown(full, 0, 0.033);
		expect(full[shown]).toBe(" ");
		expect(shown).toBeGreaterThanOrEqual(full.length * 0.1);
		expect(nextShown("abc def", 0, 0.01)).toBe(3);
		expect(nextShown(full, full.length - 3, 1)).toBe(full.length);
	});

	it("reports upload progress, keeps the files of a failed upload and retries", async () => {
		const seen: (number | null)[] = [];
		let fail = true;
		const agent = mockAgent({ "*": [say("seen")] });
		const chat: AgentChatController = createAgentChat({
			agent,
			attachments: {
				upload: async (_file, { onprogress }) => {
					onprogress(0.5);
					seen.push(chat.uploading);
					if (fail) throw new Error("down");
					return { url: "/f" };
				},
			},
		});
		chat.send({ text: "look", files: [new File(["x"], "a.txt", { type: "text/plain" })] });
		await until(() => chat.status === "error");
		expect(seen).toEqual([0.5]);
		expect(chat.messages[0]?.content).toBe("look");
		fail = false;
		chat.retry();
		await ready(chat);
		expect(JSON.stringify(agent.inputs[0]?.messages)).toContain('"value":"/f"');
	});

	it("summarizes the screen without inputs, private parts or personal numbers", () => {
		document.body.innerHTML = `<h1>Order of ana@x.com</h1><div data-private><h2>Secret</h2></div>
			<input value="hunter2"><table><thead><tr><th>Item</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>
			<h2>Card 4111 1111 1111 1111</h2>`;
		expect(screenSummary()).toBe(
			"Heading: Order of [email]\nHeading: Card [number]\nTable (1 rows): Item"
		);
		document.body.innerHTML = "";
	});

	it("registers a chat tool with the browser's agent too", () => {
		const registered: string[] = [];
		const tool = defineChatTool({ name: "find", execute: () => 1 });
		const handle = registerAgentTools([tool], {
			env: {
				document: {
					modelContext: {
						registerTool: (t: { name: string }) => registered.push(t.name),
						unregisterTool: () => {},
					},
				},
			},
		});
		expect(registered).toEqual(["find"]);
		handle.unregister();
	});
});

describe("frontend tools run once (#2460)", () => {
	it("never replays a run whose tool was running at the reload", async () => {
		let saved: ChatSnapshot | undefined;
		let ran = 0;
		const send = defineChatTool({
			name: "send",
			execute: () => {
				ran++;
				return new Promise<never>(() => {});
			},
		});
		const events = [
			{ type: "TOOL_CALL_START", toolCallId: "c", toolCallName: "send" },
			{ type: "TOOL_CALL_END", toolCallId: "c" },
			{ type: "RUN_FINISHED" },
		];
		const make = () =>
			createAgentChat({
				agent: "/a",
				threadId: "t",
				tools: [send],
				resumeUrl: () => "/resume",
				fetch: async () => sse(events),
				history: {
					list: async () => [],
					load: async () => saved ?? null,
					save: async (s) => void (saved = s),
				},
			});
		const first = make();
		first.send("go");
		await until(() => ran === 1 && saved?.runs[0]?.status === "running");
		const second = make();
		await until(() => second.turns.length === 1 && second.status === "error");
		expect(ran).toBe(1);
		first.destroy();
		second.destroy();
	});

	it("releases a running tool on Stop, and the next run is accepted", async () => {
		let aborted = false;
		const wait = defineChatTool({
			name: "wait",
			execute: (_, { signal }) => {
				signal.addEventListener("abort", () => (aborted = true));
				return new Promise<never>(() => {});
			},
		});
		const agent = mockAgent({ go: [{ tool: "wait", args: {} }], "*": [say("next")] });
		const chat = createAgentChat({ agent, tools: [wait] });
		chat.send("go");
		await until(() => agent.inputs.length === 1 && chat.turns[0]?.parts.length === 1);
		await until(() => chat.status === "submitted" || chat.status === "streaming");
		chat.stop();
		expect(aborted).toBe(true);
		chat.send("again");
		await ready(chat);
		expect(agent.inputs[1]!.messages.some((m) => m.role === "tool")).toBe(true);
	});
});
