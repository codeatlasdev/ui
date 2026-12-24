import { afterEach, describe, expect, it } from "bun:test";
import { tick } from "svelte";
import {
	allByRole,
	byRole,
	checkA11y,
	click,
	press,
	render,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { soundBus } from "../utils/sound-bus.js";
import AgentChat from "./AgentChat.svelte";
import AgentWindow from "./AgentWindow.svelte";
import { askContext, openAgent, subject } from "./ask.js";
import { createAgentChat } from "./chat.svelte.js";
import { callTool, mockAgent, say } from "./testing/index.js";
import { defineChatTool } from "./tools.js";
import type { ChatSnapshot } from "./types.js";

async function until(check: () => unknown) {
	// Zero-delay turns until it holds: a lazy chunk takes longer on a loaded machine than any count of them.
	const deadline = Date.now() + 4000;
	while (!check() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 0));
	await tick();
	expect(check()).toBeTruthy();
}
const field = () => document.querySelector(".ca-composer__input") as HTMLTextAreaElement;
async function type(text: string) {
	field().value = text;
	field().dispatchEvent(new Event("input", { bubbles: true }));
	await tick();
}
const key = (init: KeyboardEventInit) =>
	window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
const echo = () => mockAgent({ "*": [say("answer")] });

afterEach(() => localStorage.clear());

describe("the chat screen", () => {
	it("expands a slash command before sending", async () => {
		const agent = echo();
		const chat = createAgentChat({ agent });
		render(AgentChat, {
			chat,
			commands: [{ name: "order", description: "Look up", expand: (r: string) => `Find ${r}` }],
		});
		await type("/order 42");
		await press(field(), "Escape");
		await press(field(), "Enter");
		await until(() => agent.inputs.length === 1);
		expect(agent.inputs[0]!.messages[0]?.content).toBe("Find 42");
	});

	it("offers follow-ups after an answer; an ellipsis fills the field", async () => {
		const agent = echo();
		const chat = createAgentChat({ agent });
		const { container } = render(AgentChat, {
			chat,
			followups: () => [
				{ label: "More", prompt: "Tell me more" },
				{ label: "About…", prompt: "Tell me about …" },
			],
		});
		chat.send("q");
		await until(() => allByRole(container, "button", { name: "More" }).length);
		await click(byRole(container, "button", { name: "About…" }));
		expect(field().value).toBe("Tell me about ");
		expect(agent.inputs).toHaveLength(1);
		await click(byRole(container, "button", { name: "More" }));
		await until(() => agent.inputs.length === 2);
	});

	it("loads earlier messages above the ones shown", async () => {
		const page = (id: string, before?: string) =>
			({
				threadId: "t",
				state: {},
				runs: [],
				interrupts: [],
				before,
				messages: [{ id, role: "user", content: id }],
			}) as ChatSnapshot & { before?: string };
		const chat = createAgentChat({
			agent: echo(),
			threadId: "t",
			history: {
				list: async () => [],
				load: async (_, { before }) => (before ? page("older") : page("newer", "c")),
			},
		});
		const { container } = render(AgentChat, { chat });
		await until(() => allByRole(container, "button", { name: "Load earlier messages" }).length);
		await click(byRole(container, "button", { name: "Load earlier messages" }));
		await until(() => chat.turns.length === 2);
		expect(chat.turns.map((t) => t.id)).toEqual(["older", "newer"]);
		expect(allByRole(container, "button", { name: "Load earlier messages" })).toHaveLength(0);
	});

	it("resizes the result panel with the arrows and remembers it", async () => {
		const chat = createAgentChat({ agent: echo() });
		const { container } = render(AgentChat, { chat });
		const component = (await import("./ReportBody.test.svelte")).default;
		chat.openArtifact({ title: "Report", component });
		await tick();
		const bar = container.querySelector('[role="separator"]') as HTMLElement;
		await press(bar, "ArrowLeft");
		expect(bar.getAttribute("aria-valuenow")).toBe("504");
		expect(localStorage.getItem("ca-agent-chat-panel")).toBe("504");
		await press(bar, "ArrowRight");
		await press(bar, "ArrowRight");
		expect(bar.getAttribute("aria-valuenow")).toBe("456");
	});

	it("pins the page's context and drops a dragged item", async () => {
		const agent = echo();
		const chat = createAgentChat({ agent });
		chat.useContext(() => ({ id: "page", label: "Order 42", value: "o://42" }));
		const { container } = render(AgentChat, { chat });
		await click(byRole(container, "button", { name: "Keep Order 42 attached" }));
		expect(chat.contextItems).toEqual([
			{ id: "pinned:o://42", label: "Order 42", value: "o://42" },
		]);
		const drop = new Event("drop", { bubbles: true, cancelable: true });
		Object.defineProperty(drop, "dataTransfer", {
			value: {
				types: ["application/x-ca-context"],
				getData: () => JSON.stringify({ id: "r", label: "Row", value: "r://1" }),
			},
		});
		container.querySelector(".ca-agent-chat")!.dispatchEvent(drop);
		await tick();
		expect(chat.contextItems.map((i) => i.label)).toEqual(["Order 42", "Row"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("shows numbered chips, three sources, reasons after a thumbs down", async () => {
		const search = defineChatTool({
			name: "search",
			sources: () => [1, 2, 3, 4].map((n) => ({ key: `k${n}`, title: `T${n}`, url: `/s${n}` })),
		});
		const agent = mockAgent({
			"*": [{ tool: "search", args: {}, result: [] }, say("See [#k2].")],
		});
		const rated: unknown[] = [];
		const chat = createAgentChat({
			agent,
			tools: [search],
			history: {
				list: async () => [],
				load: async () => null,
				feedback: async (_, value, reason) => void rated.push([value, reason]),
			},
		});
		const { container } = render(AgentChat, { chat });
		chat.send("q");
		await until(() => container.querySelector(".ca-citation") && chat.status === "ready");
		expect(container.querySelectorAll(".ca-sources__item")).toHaveLength(3);
		await click(byRole(container, "button", { name: "+1 more" }));
		expect(container.querySelectorAll(".ca-sources__item")).toHaveLength(4);
		await click(byRole(container, "button", { name: "Bad response" }));
		await click(byRole(container, "button", { name: "Too long" }));
		expect(rated).toEqual([
			["down", undefined],
			["down", "Too long"],
		]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("labels and previews editable money, and asks before undoing", async () => {
		const undone: number[] = [];
		const refund = defineChatTool({
			name: "refund",
			inputSchema: { type: "object", properties: { amount: { title: "Amount to refund" } } },
			approval: () => ({
				summary: "Refund",
				editable: ["amount"],
				fields: { amount: { currency: "USD" } },
			}),
			preview: (i: { amount: number }) => [{ label: "Balance", after: `$${i.amount}` }],
			execute: () => ({ ok: true }),
			undo: () => void undone.push(1),
		});
		const chat = createAgentChat({
			agent: mockAgent({ "*": [callTool("refund", { amount: 40 }), say("ok")] }),
			tools: [refund],
		});
		const { container } = render(AgentChat, { chat });
		chat.send("q");
		await until(() => container.querySelector(".ca-approval"));
		expect(container.querySelector(".ca-approval")?.textContent).toContain("Amount to refund");
		await until(() => container.querySelector(".ca-approval ins")?.textContent === "$40");
		await click(byRole(container, "button", { name: "Approve", exact: true }));
		await until(() => allByRole(container, "button", { name: "Undo: Refund" }).length);
		await click(byRole(container, "button", { name: "Undo: Refund" }));
		expect(document.activeElement?.textContent?.trim()).toBe("Keep");
		expect(undone).toHaveLength(0);
		await click(byRole(container, "button", { name: "Undo", exact: true }));
		await until(() => undone.length === 1);
	});

	it("plays a cue on an answer only with sound", async () => {
		const cues: string[] = [];
		const off = soundBus.listen((c) => cues.push(c));
		const chat = createAgentChat({ agent: echo() });
		render(AgentChat, { chat, sound: true });
		chat.send("q");
		await until(() => cues.includes("success"));
		off();
	});
});

describe("the window", () => {
	it("toggles by shortcut, remembers where it was and hides over a page chat", async () => {
		const chat = createAgentChat({ agent: echo() });
		render(AgentWindow, { chat, shortcut: "ctrl+j", storageKey: "w" });
		key({ key: "j", ctrlKey: true });
		await until(() => document.querySelector(".ca-agent-window"));
		await click(byRole(document.body, "button", { name: "Dock to the side" }));
		await until(() => localStorage.getItem("w")?.includes('"docked":"right"'));
		key({ key: "j", ctrlKey: true });
		await until(() => !document.querySelector(".ca-agent-window"));
		render(AgentChat, { chat });
		await tick();
		expect(document.querySelector(".ca-agent-launcher")).toBeNull();
	});

	it("opens from openAgent() with a question and context", async () => {
		const agent = echo();
		const chat = createAgentChat({ agent });
		openAgent({ prompt: "why", context: { id: "c", label: "Sales", value: "1" } });
		render(AgentWindow, { chat });
		await until(() => agent.inputs.length === 1);
		expect(agent.inputs[0]!.context).toEqual([{ description: "Sales", value: "1" }]);
		await until(() => document.querySelector(".ca-agent-window"));
	});

	it("asks about the focused element", async () => {
		const row = document.body.appendChild(document.createElement("button"));
		const stop = askContext({ id: "o", label: "Order", value: "o://1" })(row);
		row.focus();
		expect(subject()).toEqual([{ id: "o", label: "Order", value: "o://1" }]);
		const chat = createAgentChat({ agent: echo() });
		render(AgentWindow, { chat });
		key({ key: "Ô", code: "KeyJ", altKey: true, shiftKey: true });
		await until(() => chat.contextItems.length === 1);
		(stop as (() => void) | undefined)?.();
		row.remove();
	});
});

describe("a long thread", () => {
	it("mounts the newest turns, more on demand, without rebuilding the unchanged", async () => {
		const chat = createAgentChat({ agent: echo() });
		const messages = Array.from({ length: 100 }, (_, i) => ({
			id: `u${i}`,
			role: "user" as const,
			content: `q${i}`,
		}));
		chat.restore({ threadId: "big", messages, state: {}, runs: [], interrupts: [] });
		const first = chat.turns[0];
		const { container } = render(AgentChat, { chat });
		await tick();
		expect(container.querySelectorAll(".ca-turn")).toHaveLength(40);
		await click(byRole(container, "button", { name: "Load earlier messages" }));
		expect(container.querySelectorAll(".ca-turn")).toHaveLength(80);
		chat.send("new");
		await until(() => chat.status === "ready" && chat.turns.length === 101);
		expect(chat.turns[0]).toBe(first);
	});
});

describe("a long thread", () => {
	it("mounts the newest turns, more on demand, without rebuilding the unchanged", async () => {
		const chat = createAgentChat({ agent: echo() });
		const messages = Array.from({ length: 100 }, (_, i) => ({
			id: `u${i}`,
			role: "user" as const,
			content: `q${i}`,
		}));
		chat.restore({ threadId: "big", messages, state: {}, runs: [], interrupts: [] });
		const first = chat.turns[0];
		const { container } = render(AgentChat, { chat });
		await tick();
		expect(container.querySelectorAll(".ca-turn")).toHaveLength(40);
		await click(byRole(container, "button", { name: "Load earlier messages" }));
		expect(container.querySelectorAll(".ca-turn")).toHaveLength(80);
		chat.send("new");
		await until(() => chat.status === "ready" && chat.turns.length === 101);
		expect(chat.turns[0]).toBe(first);
	});
});
