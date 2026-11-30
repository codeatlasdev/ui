import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Harness from "./PopoverSheet.test.svelte";

// #1069: an anchored popover on a phone covers what sits beside its trigger. `mobile="sheet"` makes
// it a bottom sheet below 900px (one trigger, one body, one `open`) and keeps the popover above.
describe("Popover mobile=sheet (#1069)", () => {
	it("below 900px opens a full-width bottom sheet; Escape closes and focus returns", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness);
		const trigger = screen.getByRole("button", { name: "Status" });
		await trigger.click();
		const sheet = page.getByRole("dialog", { name: "Connection status" });
		await expect.element(sheet).toBeVisible();
		await settled();
		const box = sheet.element().getBoundingClientRect();
		expect(Math.round(box.width)).toBe(window.innerWidth);
		expect(Math.round(box.bottom)).toBe(window.innerHeight);
		expect(document.querySelectorAll(".probe-body")).toHaveLength(1);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await userEvent.keyboard("{Escape}");
		await expect.element(sheet).not.toBeInTheDocument();
		await expect.poll(() => document.activeElement).toBe(trigger.element());
	});

	it("from 900px stays an anchored popover", async () => {
		await page.viewport(1440, 900);
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Status" }).click();
		await expect.element(page.getByText("All services connected.")).toBeVisible();
		expect(document.querySelector(".ca-popover-content")).not.toBeNull();
		expect(document.querySelector("dialog.ca-sheet")).toBeNull();
	});
});
