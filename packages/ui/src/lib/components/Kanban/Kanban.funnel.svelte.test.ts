import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./KanbanFunnel.test.svelte";

// #1064: the compact board opened on an empty first stage, the active tab stayed off-screen, and a
// long stage name pushed the counts of the others out of the strip.
const tabs = () => [...document.querySelectorAll<HTMLElement>(".ca-kanban__tab")];
const frame = () => {
	const { promise, resolve } = Promise.withResolvers<void>();
	requestAnimationFrame(() => resolve());
	return promise;
};

describe("Kanban compact on a phone (#1064)", () => {
	it("opens on the first stage with cards", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness);
		await expect
			.element(screen.getByRole("tab", { selected: true }))
			.toHaveAccessibleName(/Qualified/);
		await expect.element(screen.getByText("Deal q0")).toBeVisible();
	});

	it("value selects the stage and onvaluechange reports the user's choice", async () => {
		await page.viewport(390, 844);
		const changes: string[] = [];
		const screen = await render(Harness, {
			value: "won",
			onvaluechange: (id: string) => changes.push(id),
		});
		await expect.element(screen.getByRole("tab", { selected: true })).toHaveAccessibleName(/Won/);
		await screen.getByRole("tab", { name: /Contract/ }).click();
		await expect.poll(() => changes).toEqual(["negotiation"]);
	});

	it("keeps the active tab inside the strip, and names truncate without cutting a count", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness, { value: "won" });
		await frame();
		const strip = (
			document.querySelector(".ca-kanban__tabs") as HTMLElement
		).getBoundingClientRect();
		await expect
			.poll(() => {
				const r = (
					screen.getByRole("tab", { selected: true }).element() as HTMLElement
				).getBoundingClientRect();
				return r.left >= strip.left - 0.5 && r.right <= strip.right + 0.5;
			})
			.toBe(true);
		for (const tab of tabs()) {
			const count = tab.querySelector(".ca-kanban__count") as HTMLElement;
			expect(count.scrollWidth, tab.textContent ?? "").toBeLessThanOrEqual(count.clientWidth);
			// No tab takes more than about half the strip.
			expect(tab.getBoundingClientRect().width).toBeLessThanOrEqual(strip.width * 0.6);
		}
	});
});
