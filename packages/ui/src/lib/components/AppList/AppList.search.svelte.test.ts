import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./AppListHarness.test.svelte";

// #1044: the search of a list can be one icon on the toolbar that opens into the field, so the toolbar
// keeps one line; "/" opens it from anywhere outside a field, Escape on an empty field closes it.
describe("AppList search=expand (#1044)", () => {
	it("starts as a button; a click opens the field and focuses it", async () => {
		const screen = await render(Harness, { search: "expand" });
		expect(screen.container.querySelector(".ca-search-field")).toBeNull();
		const btn = screen.getByRole("button", { name: "Search" });
		await expect.element(btn).toHaveAttribute("aria-expanded", "false");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await userEvent.click(btn);
		const field = screen.getByPlaceholder("Search…");
		await expect.element(field).toHaveFocus();
		await userEvent.fill(field, "Ana");
		await expect.element(screen.getByRole("list", { name: "Results" })).toHaveTextContent("Ana");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it('"/" opens and focuses it; Escape on an empty field closes it back to the button', async () => {
		const screen = await render(Harness, { search: "expand" });
		await userEvent.keyboard("/");
		const field = screen.getByPlaceholder("Search…");
		await expect.element(field).toHaveFocus();
		await expect.element(field).toHaveValue("");
		await userEvent.keyboard("{Escape}");
		await expect.element(screen.getByRole("button", { name: "Search" })).toHaveFocus();
		expect(screen.container.querySelector(".ca-search-field")).toBeNull();
	});

	it("stays open while it holds a query", async () => {
		const screen = await render(Harness, { search: "expand" });
		await userEvent.click(screen.getByRole("button", { name: "Search" }));
		await userEvent.keyboard("Bru");
		await userEvent.keyboard("{Escape}");
		await expect.element(screen.getByPlaceholder("Search…")).toHaveValue("Bru");
	});

	it("the default stays a visible field", async () => {
		const screen = await render(Harness, {});
		await expect.element(screen.getByPlaceholder("Search…")).toBeVisible();
	});
});
