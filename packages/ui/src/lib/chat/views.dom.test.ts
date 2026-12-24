import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { tick } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import AgentChat from "./AgentChat.svelte";
import AgentWindow from "./AgentWindow.svelte";
import AskAgent from "./AskAgent.svelte";
import ReportView from "./ReportView.test.svelte";
import { createAgentChat } from "./chat.svelte.js";
import { callTool, fail, mockAgent, reason, say } from "./testing/index.js";
import { defineChatTool } from "./tools.js";

async function until(check: () => unknown) {
	// Zero-delay turns until it holds: a lazy chunk takes longer on a loaded machine than any count of them.
	const deadline = Date.now() + 4000;
	while (!check() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 0));
	await tick();
	expect(check()).toBeTruthy();
}

// happy-dom has no popover API.
const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
const had = proto.showPopover;
beforeAll(() => {
	proto.showPopover ??= () => {};
	proto.hidePopover ??= () => {};
});
afterAll(() => {
	if (!had) {
		delete proto.showPopover;
		delete proto.hidePopover;
	}
});

const refund = defineChatTool({
	name: "refund",
	approval: () => ({ summary: "Refund 10", risk: "write", editable: ["amount"] }),
	execute: () => ({ ok: true }),
	undo: () => {},
});

const make = () =>
	createAgentChat({
		tools: [refund],
		agent: mockAgent({
			refund: [
				reason("Checking"),
				callTool("find", {}, 1),
				callTool("refund", { amount: 10 }),
				say("Refunded."),
			],
			boom: [fail("boom", "Server said no")],
			"*": [say("**Hello** [link](javascript:alert(1))")],
		}),
	});

describe("AgentChat", () => {
	it("welcomes, answers and renders agent text as inert markdown", async () => {
		const chat = make();
		const { container } = render(AgentChat, {
			chat,
			title: "Support",
			suggestions: [{ label: "Say hi", prompt: "hi" }],
		});
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(byRole(container, "button", { name: "Say hi" }));
		await until(() => container.querySelector("strong") && chat.status === "ready");
		expect(container.querySelector('a[href^="javascript"]')).toBeNull();
		expect(container.querySelector('[role="log"]')?.getAttribute("aria-live")).toBe("off");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("asks before the action, then offers undo", async () => {
		const chat = make();
		const { container } = render(AgentChat, { chat });
		chat.send("refund please");
		await until(() => container.querySelector(".ca-approval"));
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(byRole(container, "button", { name: "Approve", exact: true }));
		await until(() => container.textContent?.includes("Refunded."));
		expect(byRole(container, "button", { name: "Undo: Refund" })).toBeDefined();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("shows a failure with retry under the question", async () => {
		const chat = make();
		const { container } = render(AgentChat, { chat });
		chat.send("boom");
		await until(() => container.querySelector(".ca-chat-error"));
		expect(container.textContent).toContain("Server said no");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("tool views and the result panel", () => {
	it("draws a tool's view, opens a result beside the chat and closes it", async () => {
		const report = defineChatTool({ name: "report", view: ReportView });
		const chat = createAgentChat({
			tools: [report],
			agent: mockAgent({ "*": [callTool("report", {}, { rows: 2 })] }),
		});
		const { container } = render(AgentChat, { chat });
		chat.send("report");
		await until(() => container.querySelector("[data-report]"));
		await click(byRole(container, "button", { name: "Open report" }));
		await until(() => container.querySelector('[role="separator"]'));
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(byRole(container, "button", { name: "Back to the chat" }));
		await until(() => !container.querySelector('[role="separator"]'));
	});
});

describe("AgentWindow", () => {
	it("opens from the button, closes with focus back and badges", async () => {
		const chat = make();
		const { container } = render(AgentWindow, { chat, label: "Helper" });
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(byRole(document.body, "button", { name: "Open assistant: Helper" }));
		await until(() => document.querySelector(".ca-agent-chat"));
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await click(byRole(document.body, "button", { name: "Close", exact: true }));
		await until(() => document.activeElement?.classList.contains("ca-agent-launcher"));
		chat.send("hi");
		await until(() => document.querySelector(".ca-agent-launcher__badge"));
	});
});

describe("AskAgent", () => {
	it("answers in a thread of its own", async () => {
		const chat = make();
		const own = chat.threadId;
		render(AskAgent, { chat, prompt: "why", context: { id: "s", label: "Sales", value: "1" } });
		await click(byRole(document.body, "button", { name: "Explain" }));
		await until(() => document.querySelector(".ca-ask-agent strong"));
		expect(chat.threadId).toBe(own);
		expect(chat.turns).toHaveLength(0);
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
