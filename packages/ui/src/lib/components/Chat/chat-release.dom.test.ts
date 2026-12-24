import { describe, expect, it, mock } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ChatError from "./ChatError.svelte";
import ChatThreadList from "./ChatThreadList.svelte";
import MessageComposer from "./MessageComposer.svelte";

describe("MessageComposer while streaming (#2437)", () => {
	it("keeps the default: Enter does not send, Send is replaced by Stop", async () => {
		const onsend = mock();
		const { container } = render(MessageComposer, {
			value: "next",
			streaming: true,
			onstop: () => {},
			onsend,
		});
		await press(container.querySelector("textarea") as HTMLElement, "Enter");
		expect(onsend).not.toHaveBeenCalled();
		expect(container.querySelectorAll(".ca-composer__btn--send")).toHaveLength(1);
	});

	it("opted in: Enter sends and Stop stays beside Send", async () => {
		const onsend = mock();
		const { container } = render(MessageComposer, {
			value: "next",
			streaming: true,
			allowSendWhileStreaming: true,
			onstop: () => {},
			onsend,
		});
		expect(byRole(container, "button", { name: "Stop response", exact: true })).toBeDefined();
		expect(byRole(container, "button", { name: "Send", exact: true })).toBeDefined();
		await press(container.querySelector("textarea") as HTMLElement, "Enter");
		expect(onsend).toHaveBeenCalledWith("next", []);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("ChatThreadList (#2464)", () => {
	const day = 86_400_000;
	const threads = [{ id: "a", title: "Old order", updatedAt: Date.now() - 4 * day }];

	it("groups the last 7 days and renames on blur", async () => {
		const onrename = mock();
		const { container } = render(ChatThreadList, { threads, onrename });
		expect(container.querySelector("h3")?.textContent).toBe("Last 7 days");
		await click(byRole(container, "button", { name: "Rename Old order" }));
		const input = container.querySelector("input") as HTMLInputElement;
		input.value = "New name";
		input.dispatchEvent(new Event("input", { bubbles: true }));
		input.dispatchEvent(new FocusEvent("blur"));
		expect(onrename.mock.calls).toEqual([["a", "New name"]]);
	});
});

describe("ChatError retryAfter (#2464)", () => {
	it("shows the countdown outside what is announced", async () => {
		const onretry = mock();
		const { container } = render(ChatError, { code: "rate_limited", retryAfter: 20, onretry });
		const ticking = container.querySelector('[aria-hidden="true"]:not(svg)');
		expect(ticking?.textContent).toContain("20 s");
		await click(byRole(container, "button", { name: "Try again" }));
		expect(onretry).toHaveBeenCalledTimes(1);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
