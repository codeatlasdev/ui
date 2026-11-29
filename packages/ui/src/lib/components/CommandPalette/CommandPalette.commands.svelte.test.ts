import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./CommandPaletteCommands.test.svelte";

const palette = () => page.getByRole("dialog", { name: "Command palette" });
const input = () => page.getByPlaceholder("Search…");

// #1179: the palette opened only with Mod+K (nothing to tap on a phone) and listed routes only.
// #1137: actions need a group and keywords, and two actions with one label must stay distinguishable.
describe("palette trigger and commands", () => {
	it("390px: the trigger opens it, Mod+K still does", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness);
		const trigger = screen.getByRole("button", { name: "Search" });
		expect(trigger.element().getAttribute("aria-keyshortcuts")).toMatch(/^(Meta|Control)\+K$/);
		await trigger.click();
		await expect.element(palette()).toBeVisible();
		await userEvent.keyboard("{Escape}");
		await expect.element(palette()).not.toBeInTheDocument();
		await userEvent.keyboard("{Control>}k{/Control}");
		await expect.element(palette()).toBeVisible();
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("same label in two groups stays distinct", async () => {
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Search" }).click();
		await expect.element(page.getByText("Sales", { exact: true })).toBeVisible();
		await expect.element(page.getByText("Purchases", { exact: true })).toBeVisible();
		await userEvent.type(input(), "new");
		const options = page.getByRole("option", { name: /^New/ });
		await expect.element(options).toHaveLength(2);
		await expect.element(page.getByRole("option", { name: "New Sales" })).toBeVisible();
		await expect.element(page.getByRole("option", { name: "New Purchases" })).toBeVisible();
	});

	it("keyword finds a command; Enter runs it and closes", async () => {
		const ran = vi.fn();
		const screen = await render(Harness, { ran });
		await screen.getByRole("button", { name: "Search" }).click();
		await userEvent.type(input(), "proposal");
		await expect.element(page.getByRole("option")).toHaveLength(1);
		await userEvent.keyboard("{Enter}");
		expect(ran).toHaveBeenCalledExactlyOnceWith("sale");
		await expect.element(palette()).not.toBeInTheDocument();
	});

	it("click runs the command and closes", async () => {
		const ran = vi.fn();
		const screen = await render(Harness, { ran });
		await screen.getByRole("button", { name: "Search" }).click();
		// Unfiltered, the row says "New": its group names it.
		await page
			.getByRole("group", { name: "Purchases" })
			.getByRole("option", { name: "New" })
			.click();
		expect(ran).toHaveBeenCalledExactlyOnceWith("purchase");
		await expect.element(palette()).not.toBeInTheDocument();
	});
});
