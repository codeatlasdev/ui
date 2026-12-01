import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import Harness from "./TitleRowHarness.test.svelte";

// #1315: the ⋯ menu holds every command of the old native menu, with its shortcut.
describe("AppMenu (#1315)", () => {
	it("opens a menu of the commands with their shortcuts and passes axe", async () => {
		const screen = await render(Harness, { probe: { os: "windows" } });
		await screen.getByRole("button", { name: "App menu" }).click();
		await expect.element(screen.getByRole("menuitem", { name: /New window/ })).toBeVisible();
		await expect.element(screen.getByText(/^(Ctrl\+N|⌘N)$/)).toBeVisible();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("picks a command and closes", async () => {
		const oncommand = vi.fn();
		const screen = await render(Harness, { probe: { os: "linux" }, oncommand });
		await screen.getByRole("button", { name: "App menu" }).click();
		await screen.getByRole("menuitem", { name: /Quit/ }).click();
		expect(oncommand).toHaveBeenCalledWith("quit");
		await expect.element(screen.getByRole("menuitem", { name: /Quit/ })).not.toBeInTheDocument();
	});
});
