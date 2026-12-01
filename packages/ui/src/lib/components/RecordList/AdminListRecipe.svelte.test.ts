import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Phone from "../../../../../../site/src/demos/layout/admin-list/Phone.svelte";
import Wide from "../../../../../../site/src/demos/layout/admin-list/Wide.svelte";
import { checkA11y } from "../../../../tests/a11y";

// The admin list recipe (#1462): the demos on its page, at a desktop page width and in a 360px slot.
describe("Admin list (#1462)", () => {
	it("drawer sections say when empty", async () => {
		await page.viewport(1440, 900);
		const screen = await render(Wide);
		await expect.element(page.getByRole("button", { name: "Boreal Labs" })).toBeVisible();
		// page 1 holds four of the eight customers
		expect(document.querySelectorAll(".ca-record-row").length).toBe(4);
		await page.getByRole("button", { name: "Boreal Labs" }).click();
		await expect.element(page.getByRole("heading", { name: "History" })).toBeVisible();
		await expect.element(page.getByText("No history yet")).toBeVisible();
		await expect.element(page.getByText("No related records")).toBeVisible();
		await expect.element(page.getByText("No activity")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("search goes back to page 1", async () => {
		await page.viewport(1440, 900);
		await render(Wide);
		await page.getByRole("button", { name: "Page 2" }).click();
		await expect.element(page.getByRole("button", { name: "Harbor Media" })).toBeVisible();
		await page.getByRole("searchbox").fill("atlas");
		await expect.element(page.getByRole("button", { name: "Atlas Co" })).toBeVisible();
		expect(document.querySelectorAll(".ca-record-row").length).toBe(1);
	});

	it("360px: one Filters button, no side scroll", async () => {
		await page.viewport(390, 844);
		const screen = await render(Phone);
		await expect.element(page.getByRole("button", { name: /Filters/ })).toBeVisible();
		const root = document.documentElement;
		expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
