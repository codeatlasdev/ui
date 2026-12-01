import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/index.js";
import Harness from "./CollectionGroup.test.svelte";

afterEach(() => {
	setLocale("en");
	document.documentElement.classList.remove("dark");
});

const queue = (id: string, name: string, people: string[] = []) => ({ id, name, people });
const oneFullFourEmpty = [
	queue("a", "Triage", ["Ana", "Bruno"]),
	queue("b", "Billing"),
	queue("c", "Refunds"),
	queue("d", "Escalations"),
	queue("e", "Spam"),
];
const allEmpty = oneFullFourEmpty.map((q) => ({ ...q, people: [] }));
const noneEmpty = oneFullFourEmpty.map((q) => ({ ...q, people: ["Ana"] }));
const href = (q: { id: string }) => `#queue-${q.id}`;

describe("CollectionGroup (#992)", () => {
	it("1 full + 4 empty: one card and one line, at most 56px taller than the card", async () => {
		const screen = await render(Harness, { queues: oneFullFourEmpty, href });
		expect(screen.getByTestId("card").elements()).toHaveLength(1);
		const line = screen.getByRole("group", { name: /Nothing pending in/ });
		await expect.element(line).toBeVisible();
		await expect
			.element(line)
			.toHaveTextContent("Nothing pending in: Billing, Refunds, Escalations, and Spam");
		const grid = screen.container.querySelector(".grid") as HTMLElement;
		const card = screen.getByTestId("card").element();
		expect(grid.getBoundingClientRect().height).toBeLessThanOrEqual(
			card.getBoundingClientRect().height + 56
		);
		// The line spans the whole row, under the card.
		const box = line.element().getBoundingClientRect();
		expect(box.width).toBeGreaterThanOrEqual(grid.getBoundingClientRect().width - 1);
		expect(box.top).toBeGreaterThanOrEqual(card.getBoundingClientRect().bottom);
	});

	it("all empty: only the line, none of the cards", async () => {
		const screen = await render(Harness, { queues: allEmpty, href });
		expect(screen.getByTestId("card").elements()).toHaveLength(0);
		await expect
			.element(screen.getByRole("group", { name: /Nothing pending in/ }))
			.toHaveTextContent("Nothing pending in: Triage, Billing, Refunds, Escalations, and Spam");
	});

	it("none empty: every collection is a card and there is no line", async () => {
		const screen = await render(Harness, { queues: noneEmpty, href });
		expect(screen.getByTestId("card").elements()).toHaveLength(5);
		expect(screen.getByRole("group").elements()).toHaveLength(0);
	});

	it("each empty name is a link to its collection, inside the labelled group", async () => {
		const screen = await render(Harness, { queues: oneFullFourEmpty, href });
		const group = screen.getByRole("group", { name: "Nothing pending in" });
		expect(group.getByRole("link").elements()).toHaveLength(4);
		const link = screen.getByRole("link", { name: "Refunds" });
		await expect.element(link).toHaveAttribute("href", "#queue-c");
		expect(screen.getByRole("link").elements()).toHaveLength(4);
	});

	it("a single empty reads without a conjunction", async () => {
		const screen = await render(Harness, {
			queues: [queue("a", "Triage", ["Ana"]), queue("b", "Billing")],
			href,
		});
		await expect
			.element(screen.getByRole("group", { name: /Nothing pending in/ }))
			.toHaveTextContent("Nothing pending in: Billing");
	});

	it("keyboard: Tab reaches each name in order, Enter selects", async () => {
		const onselect = vi.fn();
		const screen = await render(Harness, { queues: oneFullFourEmpty, onselect });
		expect(screen.getByRole("link").elements()).toHaveLength(0);
		await userEvent.tab();
		await expect.element(screen.getByRole("button", { name: "Billing" })).toHaveFocus();
		await userEvent.tab();
		await expect.element(screen.getByRole("button", { name: "Refunds" })).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(onselect).toHaveBeenCalledOnce();
		expect(onselect.mock.calls[0][0].id).toBe("c");
	});

	it("speaks the user's language and list format", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, { queues: oneFullFourEmpty, href });
		await expect
			.element(screen.getByRole("group", { name: /Nada pendente em/ }))
			.toHaveTextContent("Nada pendente em: Billing, Refunds, Escalations e Spam");
	});

	it("a name with no href or onselect is plain text", async () => {
		const screen = await render(Harness, { queues: oneFullFourEmpty });
		expect(screen.getByRole("link").elements()).toHaveLength(0);
		expect(screen.getByRole("button").elements()).toHaveLength(0);
		await expect.element(screen.getByText("Refunds")).toBeVisible();
	});

	for (const scheme of ["light", "dark"] as const) {
		it(`axe clean in ${scheme}: mixed, all empty and none empty`, async () => {
			document.documentElement.classList.toggle("dark", scheme === "dark");
			for (const queues of [oneFullFourEmpty, allEmpty, noneEmpty]) {
				const screen = await render(Harness, { queues, href });
				expect(await checkA11y(screen.container)).toHaveNoViolations();
				await screen.unmount();
			}
		});
	}
});
