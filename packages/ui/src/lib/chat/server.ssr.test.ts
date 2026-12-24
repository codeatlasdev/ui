import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import AgentChat from "./AgentChat.svelte";
import AgentWindow from "./AgentWindow.svelte";
import { createAgentChat } from "./chat.svelte.js";

describe("chat on the server", () => {
	it("creates and renders without a request", () => {
		let requests = 0;
		const chat = createAgentChat({
			agent: "/api/agent",
			threadId: "t",
			fetch: async () => {
				requests++;
				return new Response();
			},
		});
		const screen = render(AgentChat, { props: { chat, title: "Support" } });
		expect(screen.body).toContain("How can I help?");
		expect(render(AgentWindow, { props: { chat } }).body).toContain("ca-agent-launcher");
		expect(requests).toBe(0);
	});
});
