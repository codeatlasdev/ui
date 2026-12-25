// What the screen itself holds of a person (the field, the picked files, a command on its way) leaves with them.
import { afterEach, describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { fill, press, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { endSession, startSession } from "../state/index.js";
import AgentChat from "./AgentChat.svelte";
import { createAgentChat } from "./chat.svelte.js";
import { mockAgent, say } from "./testing/index.js";

afterEach(() => endSession());

describe("AgentChat when somebody else signs in", () => {
	it("drops a command that was still being written", async () => {
		startSession("ana");
		const slow = Promise.withResolvers<string>();
		const chat = createAgentChat({ agent: mockAgent({ "*": [say("ok")] }) });
		const commands = [{ name: "debt", description: "d", expand: () => slow.promise }];
		const { container } = render(AgentChat, { chat, commands });
		const field = container.querySelector("textarea") as HTMLTextAreaElement;
		await fill(field, "/debt Ana");
		await press(field, "Enter", { ctrlKey: true });
		startSession("bia");
		flushSync();
		slow.resolve("Ana's debt");
		await new Promise((r) => requestAnimationFrame(r));
		flushSync();
		expect([chat.turns.length, field.value]).toEqual([0, ""]);
		expect(JSON.stringify({ ...localStorage })).not.toContain("Ana");
	});

	it("drops it in the app's own thread too, when the next person arrives", async () => {
		startSession("ana");
		const slow = Promise.withResolvers<string>();
		const chat = createAgentChat({
			agent: mockAgent({ "*": [say("ok")] }),
			threadId: "main",
			history: { list: async () => [], load: async () => null },
		});
		const commands = [{ name: "debt", description: "d", expand: () => slow.promise }];
		const { container } = render(AgentChat, { chat, commands });
		const field = container.querySelector("textarea") as HTMLTextAreaElement;
		await fill(field, "/debt Ana");
		await press(field, "Enter", { ctrlKey: true });
		endSession();
		startSession("bia");
		flushSync();
		slow.resolve("Ana's debt");
		await new Promise((r) => requestAnimationFrame(r));
		flushSync();
		expect([chat.turns.length, field.value]).toEqual([0, ""]);
	});

	it("drops the files that were picked", async () => {
		startSession("ana");
		const chat = createAgentChat({
			agent: mockAgent({}),
			attachments: { accept: "*/*", upload: async () => ({ url: "u" }) } as never,
		});
		const { container } = render(AgentChat, { chat });
		const input = container.querySelector("input[type=file]") as HTMLInputElement;
		Object.defineProperty(input, "files", { value: [new File(["x"], "ana.txt")] });
		input.dispatchEvent(new Event("change", { bubbles: true }));
		flushSync();
		expect(container.textContent).toContain("ana.txt");
		startSession("bia");
		flushSync();
		expect(container.textContent).not.toContain("ana.txt");
	});
});
