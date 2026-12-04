import { expect } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "../src/lib/components/CommandPalette/CommandPalette.test.svelte";

export const palette = () => page.getByRole("dialog", { name: "Command palette" });
export const input = () => page.getByPlaceholder("Search…");

/** Renders the harness, opens the palette and waits for the focused input. */
export const open = async (props = {}) => {
	const screen = await render(Harness, props);
	const trigger = screen.getByRole("button", { name: "Open palette" });
	await trigger.click();
	await expect.element(palette()).toBeVisible();
	await expect.element(input()).toHaveFocus();
	return { screen, trigger };
};
