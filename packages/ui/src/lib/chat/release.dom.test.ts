import { describe, expect, it } from "bun:test";
import { tick } from "svelte";
import {
	allByRole,
	byRole,
	checkA11y,
	click,
	press,
	render,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import ApprovalCard from "../components/Chat/ApprovalCard.svelte";
import MessageComposer from "../components/Chat/MessageComposer.svelte";
import MessageFeedback from "../components/Chat/MessageFeedback.svelte";
import AgentChat from "./AgentChat.svelte";
import AskAgent from "./AskAgent.svelte";
import ChatTrace from "./ChatTrace.svelte";
import { createAgentChat } from "./chat.svelte.js";
import { attachInRoot, until } from "./helpers.test.svelte.js";
import { keptCaret } from "./state-field.svelte.js";
import { emit, hold, interrupt, mockAgent, say, state } from "./testing/index.js";
import { defineChatTool } from "./tools.js";
import { lazy } from "./view/lazy.svelte.js";

describe("two equal texts", () => {
	it("draw in the approval failures, the rating reasons and the attachments", async () => {
		const card = render(ApprovalCard, {
			summary: "s",
			state: "approved",
			failed: ["same", "same"],
		});
		expect(card.container.querySelectorAll(".ca-approval__failed li")).toHaveLength(2);
		const rating = render(MessageFeedback, { value: "down", reasons: ["same", "same"] });
		expect(allByRole(rating.container, "button", { name: "same" })).toHaveLength(2);
		const file = new File(["x"], "a.txt");
		const composer = render(MessageComposer, { files: [file, file] });
		expect(composer.container.querySelectorAll(".ca-attach")).toHaveLength(2);
		await click(composer.container.querySelector(".ca-attach__remove") as HTMLElement);
		expect(composer.container.querySelectorAll(".ca-attach")).toHaveLength(1);
	});
});

describe("a part that loads on demand", () => {
	it("reports a failed load and can be asked again", async () => {
		let fail = true;
		const part = lazy(async () => {
			if (fail) throw new Error("offline");
			return { default: "part" };
		});
		part.load();
		await until(() => part.failed);
		expect(part.current).toBeUndefined();
		fail = false;
		part.load();
		await until(() => part.current === "part");
		expect(part.failed).toBe(false);
	});
});

describe("interrupt answers (#2461)", () => {
	it("refuses an edit the responseSchema does not accept", async () => {
		const agent = mockAgent({
			"*": [
				interrupt({
					id: "a",
					reason: "r",
					responseSchema: {
						type: "object",
						properties: {
							input: {
								type: "object",
								required: ["n"],
								properties: {
									n: { type: "integer", minimum: 1, maximum: 9 },
									to: { type: "string", enum: ["a", "b"] },
								},
							},
						},
					},
				}),
				say("ok"),
			],
		});
		const chat = createAgentChat({ agent });
		chat.send("q");
		await until(() => chat.status === "waiting");
		for (const input of [{ n: 0 }, { n: 1.5 }, { n: "2" }, { n: 2, to: "c" }, { to: "a" }])
			expect(chat.decide("a", { approved: true, input })).toBe(false);
		expect(agent.inputs).toHaveLength(1);
		expect(chat.decide("a", { approved: true, input: { n: 2, to: "b" } })).toBe(true);
	});
});

describe("editing a question (#2462)", () => {
	it("takes focus in the field and gives it back on Escape", async () => {
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("a")] }) });
		const { container } = render(AgentChat, { chat });
		chat.send("q");
		await until(() => chat.status === "ready");
		await click(byRole(container, "button", { name: "Edit message" }));
		await until(() => document.activeElement?.classList.contains("ca-turn__field"));
		await press(document.activeElement as HTMLElement, "Escape");
		await until(() => document.activeElement?.getAttribute("aria-label") === "Edit message");
		expect(chat.turns[0]?.question?.content).toBe("q");
	});
});

describe("shared state (#2470)", () => {
	it("keeps the caret with its text when the agent changes the field", async () => {
		expect(keptCaret("hello world", "hello brave world", 8)).toBe(14);
		expect(keptCaret("hello world", "hello world!", 5)).toBe(5);
		const chat = createAgentChat({
			agent: mockAgent({ "*": [state({ draft: "Dear Ana, hello" })] }),
			initialState: { draft: "hello" },
		});
		const field = document.body.appendChild(document.createElement("textarea"));
		const stop = attachInRoot(chat, field);
		await tick();
		field.setSelectionRange(2, 2);
		chat.send("q");
		await until(() => field.value === "Dear Ana, hello");
		expect(field.selectionStart).toBe(12);
		field.value = "typed";
		field.dispatchEvent(new Event("input"));
		expect(chat.state.draft).toBe("typed");
		stop();
		field.remove();
	});
});

describe("following the answer", () => {
	it("stays at the end when something scrolls the log down, and leaves it on a move up", async () => {
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("a")] }) });
		const { container } = render(AgentChat, { chat });
		chat.send("q");
		await until(() => chat.status === "ready");
		const log = container.querySelector(".ca-agent-chat__log") as HTMLElement;
		Object.defineProperties(log, { scrollHeight: { value: 900 }, clientHeight: { value: 200 } });
		const to = async (top: number) => {
			log.scrollTop = top;
			log.dispatchEvent(new Event("scroll"));
			await tick();
			return container.querySelector(".ca-agent-chat__jump") !== null;
		};
		expect(await to(40)).toBe(false);
		expect(await to(10)).toBe(true);
	});
});

describe("sources (#2479)", () => {
	it("gives a plain click to onsource and leaves a modified one native", async () => {
		const seen: string[] = [];
		const search = defineChatTool({
			name: "search",
			sources: () => [{ title: "Doc", url: "/doc" }],
		});
		const chat = createAgentChat({
			agent: mockAgent({ "*": [{ tool: "search", args: {}, result: 1 }, say("x")] }),
			tools: [search],
			onsource: (source) => seen.push(source.title),
		});
		const { container } = render(AgentChat, { chat });
		chat.send("q");
		await until(() => container.querySelector(".ca-turn__sources a"));
		const link = container.querySelector(".ca-turn__sources a") as HTMLAnchorElement;
		const fire = (init: MouseEventInit) => {
			let taken = false;
			// Last to hear it: reads who took the click, then stops the test browser from following it.
			const last = (e: Event) => {
				taken = e.defaultPrevented;
				e.preventDefault();
			};
			window.addEventListener("click", last, { once: true });
			link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...init }));
			return taken;
		};
		expect(fire({})).toBe(true);
		expect(fire({ ctrlKey: true })).toBe(false);
		expect(seen).toEqual(["Doc"]);
	});
});

describe("ask about (#2481)", () => {
	const proto = HTMLElement.prototype as unknown as Record<string, unknown>;

	it("queues behind a running answer instead of interrupting it", async () => {
		proto.showPopover ??= () => {};
		proto.hidePopover ??= () => {};
		const chat = createAgentChat({ agent: mockAgent({ long: [hold()], "*": [say("a")] }) });
		chat.send("long");
		await until(() => chat.status !== "ready");
		let expanded = 0;
		render(AskAgent, { chat, prompt: "why", onexpand: () => expanded++ });
		await click(byRole(document.body, "button", { name: "Explain" }));
		expect(chat.queued.map((q) => q.text)).toEqual(["why"]);
		expect(chat.turns[0]?.status).toBe("running");
		expect(expanded).toBe(1);
		chat.destroy();
	});

	it("continues in the chat with the same thread", async () => {
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("because")] }) });
		let expanded = 0;
		render(AskAgent, { chat, prompt: "why", onexpand: () => expanded++ });
		await click(byRole(document.body, "button", { name: "Explain" }));
		await until(() => document.body.textContent?.includes("because"));
		await click(byRole(document.body, "button", { name: "Continue in chat" }));
		await until(() => expanded === 1);
		expect(chat.turns.map((t) => t.question?.content)).toEqual(["why"]);
	});
});

describe("the trace (#2572)", () => {
	it("draws a subagent inside the one that started it, silently", async () => {
		const sub = (id: string, parent?: string) =>
			emit({
				type: "SUBAGENT_STARTED",
				subagentRunId: id,
				name: id,
				parentSubagentRunId: parent,
			});
		const chat = createAgentChat({
			agent: mockAgent({
				"*": [
					sub("outer"),
					sub("inner", "outer"),
					emit({
						type: "TEXT_MESSAGE_CHUNK",
						messageId: "m",
						delta: "deep",
						subagentRunId: "inner",
					}),
				],
			}),
		});
		chat.send("q");
		await until(() => chat.status === "ready");
		const { container } = render(ChatTrace, { turn: chat.turns[0]!, open: true });
		const outer = byRole(container, "group", { name: "Agent outer" });
		expect(byRole(outer, "group", { name: "Agent inner" }).textContent).toContain("deep");
		expect(container.querySelector('[aria-live]:not([aria-live="off"])')).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
