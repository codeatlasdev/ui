import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import CheckboxHarness from "./CheckboxHarness.test.svelte";

describe("Checkbox", () => {
	it("label names the checkbox; Space toggles aria-checked and the bound value", async () => {
		const screen = await render(CheckboxHarness, { label: "I accept the terms" });
		const box = screen.getByRole("checkbox", { name: "I accept the terms" });
		await expect.element(box).toHaveAttribute("aria-checked", "false");
		expect(await checkA11y(screen.container)).toHaveNoViolations();

		box.element().focus();
		await userEvent.keyboard(" ");
		await expect.element(box).toHaveAttribute("aria-checked", "true");
		await expect.element(screen.getByTestId("bound")).toHaveTextContent("true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();

		await userEvent.keyboard(" ");
		await expect.element(box).toHaveAttribute("aria-checked", "false");
		await expect.element(screen.getByTestId("bound")).toHaveTextContent("false");
	});
});
