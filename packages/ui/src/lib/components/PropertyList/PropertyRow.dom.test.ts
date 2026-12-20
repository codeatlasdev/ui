import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./PropertyRow.test.svelte";

stubPopoverApi();

describe("PropertyRow edit button", () => {
	it("is named by the label and the value, or the invitation when empty", async () => {
		const { container } = render(Harness);
		byRole(container, "button", { name: "Owner Maria", exact: true });
		byRole(container, "button", { name: "Amount R$ 10", exact: true });
		byRole(container, "button", { name: "Tag Add", exact: true });
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("inline: opens the editor in the row and Escape gives focus back", async () => {
		const { container } = render(Harness);
		await click(byRole(container, "button", { name: "Amount R$ 10" }));
		const field = await until(() =>
			container.querySelector<HTMLInputElement>("[aria-label='New amount']")
		);
		expect(document.activeElement).toBe(field);
		await press(field, "Escape");
		await until(() => !container.querySelector("[aria-label='New amount']") || null);
		expect(document.activeElement).toBe(byRole(container, "button", { name: "Amount R$ 10" }));
	});

	it("popover: the button is the trigger and a save updates the value", async () => {
		const { container } = render(Harness);
		const trigger = byRole(container, "button", { name: "Owner Maria" });
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		await click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		await click(await until(() => byRole(document.body, "button", { name: "Pick Ana" })));
		await until(() => container.textContent?.includes("Ana") || null);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
