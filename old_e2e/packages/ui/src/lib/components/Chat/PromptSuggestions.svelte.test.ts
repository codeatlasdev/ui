import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { resetMedia, touchScreen } from "../../../../tests/media";
import { touchTarget } from "../../../../tests/touch-target";
import PromptSuggestions from "./PromptSuggestions.svelte";

const items = [
	{ label: "Budget", prompt: "Show my budget" },
	{ label: "Proposals", prompt: "List open proposals" },
	{ label: "Contacts", prompt: "Who did I contact today?" },
];

afterEach(resetMedia);

describe("PromptSuggestions", () => {
	it("one chip per item, as buttons in a named group", async () => {
		const screen = await render(PromptSuggestions, { items });
		await expect.element(screen.getByRole("group", { name: "Suggestions" })).toBeVisible();
		expect(screen.getByRole("button").elements()).toHaveLength(3);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a click calls onpick with the prompt, once", async () => {
		const onpick = vi.fn();
		const screen = await render(PromptSuggestions, { items, onpick });
		await screen.getByRole("button", { name: "Proposals" }).click();
		expect(onpick).toHaveBeenCalledExactlyOnceWith("List open proposals");
	});

	it("Enter and Space pick too", async () => {
		const onpick = vi.fn();
		const screen = await render(PromptSuggestions, { items, onpick });
		(screen.getByRole("button", { name: "Budget" }).element() as HTMLElement).focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard(" ");
		expect(onpick).toHaveBeenCalledTimes(2);
	});

	it("disabled: no click, no Tab stop", async () => {
		const onpick = vi.fn();
		const screen = await render(PromptSuggestions, { items, onpick, disabled: true });
		for (const b of screen.getByRole("button").elements()) {
			(b as HTMLElement).click();
			expect((b as HTMLButtonElement).disabled).toBe(true);
		}
		await userEvent.tab();
		expect(screen.container.contains(document.activeElement)).toBe(false);
		expect(onpick).not.toHaveBeenCalled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("without items it renders nothing", async () => {
		const screen = await render(PromptSuggestions, { items: [] });
		expect(screen.container.querySelector(".ca-suggestions")).toBeNull();
	});

	it("a focused chip draws a visible ring", async () => {
		const screen = await render(PromptSuggestions, { items });
		const b = screen.getByRole("button", { name: "Budget" }).element() as HTMLElement;
		await userEvent.keyboard("{Shift}");
		b.focus();
		expect(document.activeElement).toBe(b);
		const cs = getComputedStyle(b);
		expect(cs.outlineStyle).not.toBe("none");
		expect(parseFloat(cs.outlineWidth)).toBeGreaterThan(0);
	});

	it("each chip is at least the touch target tall on a phone", async () => {
		await touchScreen();
		const screen = await render(PromptSuggestions, { items });
		for (const b of screen.getByRole("button").elements()) {
			expect(b.getBoundingClientRect().height).toBeGreaterThanOrEqual(touchTarget());
		}
	});
});
