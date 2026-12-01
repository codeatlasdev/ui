import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { setLocale } from "../../i18n/index.js";
import ChatThreadList from "./ChatThreadList.svelte";

const DAY = 86_400_000;
const threads = [
	{ id: "a", title: "Budget review", updatedAt: Date.now() },
	{ id: "b", title: "Proposal for Ana", updatedAt: Date.now() - DAY },
	{ id: "c", title: "Old thread", updatedAt: Date.now() - 9 * DAY },
	{ id: "d", title: "", updatedAt: Date.now() - 12 * DAY },
];
const polite = () => document.querySelector('[data-ca-announcer="polite"]')?.textContent;

afterEach(() => {
	vi.useRealTimers();
	setLocale("en");
});

describe("ChatThreadList", () => {
	it("groups by Today, Yesterday and Earlier, and names an untitled one", async () => {
		const screen = await render(ChatThreadList, { threads });
		const headings = screen
			.getByRole("heading")
			.elements()
			.map((h) => h.textContent?.trim());
		expect(headings).toEqual(["Today", "Yesterday", "Earlier"]);
		await expect.element(screen.getByText("Untitled")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the active thread has aria-current=true, the others none", async () => {
		const screen = await render(ChatThreadList, { threads, activeId: "b" });
		const current = [...screen.container.querySelectorAll('[aria-current="true"]')];
		expect(current).toHaveLength(1);
		expect(current[0]?.textContent).toContain("Proposal for Ana");
	});

	it("a click selects, and New chat calls onnew", async () => {
		const onselect = vi.fn();
		const onnew = vi.fn();
		const screen = await render(ChatThreadList, { threads, onselect, onnew });
		await screen.getByRole("button", { name: /Old thread/ }).click();
		expect(onselect).toHaveBeenCalledExactlyOnceWith("c");
		await screen.getByRole("button", { name: "New chat" }).click();
		expect(onnew).toHaveBeenCalledTimes(1);
	});

	it("arrows move focus between rows and Enter opens", async () => {
		const onselect = vi.fn();
		const screen = await render(ChatThreadList, { threads, onselect });
		const rows = () => [...screen.container.querySelectorAll<HTMLElement>(".ca-conversation")];
		rows()[0]?.focus();
		await userEvent.keyboard("{ArrowDown}");
		expect(document.activeElement).toBe(rows()[1]);
		await userEvent.keyboard("{ArrowDown}{ArrowUp}");
		expect(document.activeElement).toBe(rows()[1]);
		await userEvent.keyboard("{Home}");
		expect(document.activeElement).toBe(rows()[0]);
		await userEvent.keyboard("{End}");
		expect(document.activeElement).toBe(rows().at(-1));
		await userEvent.keyboard("{Enter}");
		expect(onselect).toHaveBeenCalledExactlyOnceWith("d");
	});

	it("500 threads put fewer than 60 rows in the DOM", async () => {
		const many = Array.from({ length: 500 }, (_, i) => ({
			id: `t${i}`,
			title: `Thread ${i}`,
			updatedAt: Date.now() - i * 60_000,
		}));
		const screen = await render(ChatThreadList, { threads: many, height: "24rem" });
		await vi.waitFor(() =>
			expect(screen.container.querySelectorAll(".ca-conversation").length).toBeGreaterThan(0)
		);
		expect(screen.container.querySelectorAll(".ca-conversation").length).toBeLessThan(60);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("while one responds the others are disabled and it says Responding once", async () => {
		const onselect = vi.fn();
		const spoken: string[] = [];
		let last = "";
		// A write is a change of the region's text; other DOM changes in the page are not.
		const watch = new MutationObserver(() => {
			const text = polite() ?? "";
			if (text && text !== last) spoken.push(text);
			last = text;
		});
		watch.observe(document.body, { childList: true, characterData: true, subtree: true });
		const screen = await render(ChatThreadList, { threads, running: "a", activeId: "a", onselect });
		const rows = [...screen.container.querySelectorAll<HTMLButtonElement>(".ca-conversation")];
		expect(rows.map((r) => r.getAttribute("aria-disabled") ?? String(r.disabled))).toEqual([
			"false",
			"true",
			"true",
			"true",
		]);
		rows[1]?.click();
		expect(onselect).not.toHaveBeenCalled();
		await expect.poll(() => spoken.filter((t) => t === "Responding").length).toBe(1);
		expect(rows[0]?.textContent).toContain("Responding");
		await screen.rerender({ running: "a", activeId: "a", threads: [...threads] });
		await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
		watch.disconnect();
		expect(spoken.filter((t) => t === "Responding")).toHaveLength(1);
	});

	it("search filters after the debounce", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const screen = await render(ChatThreadList, { threads, searchable: true });
		const box = screen.getByRole("searchbox").element() as HTMLInputElement;
		box.value = "ana";
		box.dispatchEvent(new Event("input", { bubbles: true }));
		await vi.advanceTimersByTimeAsync(400);
		const rows = [...screen.container.querySelectorAll(".ca-conversation")];
		expect(rows).toHaveLength(1);
		expect(rows[0]?.textContent).toContain("Proposal for Ana");
	});

	it("no matches shows the empty text", async () => {
		const screen = await render(ChatThreadList, { threads: [] });
		await expect.element(screen.getByText("No conversations")).toBeVisible();
	});

	it("rename and delete are offered per row, delete asks first", async () => {
		const onrename = vi.fn();
		const ondelete = vi.fn();
		const screen = await render(ChatThreadList, { threads, onrename, ondelete });
		await screen.getByRole("button", { name: "Delete Budget review" }).click();
		expect(ondelete).not.toHaveBeenCalled();
		await expect.element(screen.getByRole("alertdialog")).toBeVisible();
		await screen.getByRole("button", { name: "Delete", exact: true }).click();
		expect(ondelete).toHaveBeenCalledExactlyOnceWith("a");
		await screen.getByRole("button", { name: "Rename Proposal for Ana" }).click();
		const field = q<HTMLInputElement>(document.body, 'input[aria-label="Conversation name"]');
		field.value = "Ana's offer";
		field.dispatchEvent(new Event("input", { bubbles: true }));
		await userEvent.keyboard("{Enter}");
		expect(onrename).toHaveBeenCalledExactlyOnceWith("b", "Ana's offer");
	});

	it("speaks Portuguese", async () => {
		setLocale("pt-BR");
		const screen = await render(ChatThreadList, { threads, onnew: () => {} });
		await expect.element(screen.getByRole("button", { name: "Nova conversa" })).toBeVisible();
		await expect.element(screen.getByText("Anteriores")).toBeVisible();
	});
});
