import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import CheckboxGroup from "./CheckboxGroup.svelte";

const items = [
	{ value: "orders", label: "Orders", description: "Read and edit orders" },
	{ value: "billing", label: "Billing", disabled: true, description: "Ask an administrator" },
];
const describedBy = (el: Element) =>
	(el.getAttribute("aria-describedby") ?? "")
		.split(" ")
		.filter(Boolean)
		.map((id) => document.getElementById(id)?.textContent?.trim());

describe("CheckboxGroup rows (#2507)", () => {
	it("a list row reads its description and a visible group label", async () => {
		const { container, getByRole } = render(CheckboxGroup, { label: "Allow access to", items });
		expect(getByRole("group", { name: "Allow access to" })).not.toBeNull();
		const [orders, billing] = container.querySelectorAll("input");
		expect(describedBy(orders)).toEqual(["Read and edit orders"]);
		expect(describedBy(billing)).toEqual(["Ask an administrator"]);
		expect(billing.disabled).toBe(true);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	for (const variant of ["list", "cards"] as const) {
		it(`readonly ${variant}: no checkboxes, says what is on, still submits`, async () => {
			const { container } = render(CheckboxGroup, {
				variant,
				readonly: true,
				name: "scope",
				value: ["orders"],
				items,
			});
			expect(container.querySelector("input[type=checkbox]")).toBeNull();
			const [orders, billing] = container.querySelectorAll("li");
			expect(orders.textContent).toContain("Selected");
			expect(billing.textContent).toContain("Not selected");
			expect(
				[...container.querySelectorAll<HTMLInputElement>("input[type=hidden]")].map((i) => [
					i.name,
					i.value,
				])
			).toEqual([["scope", "orders"]]);
			expect(await checkA11y(container)).toHaveNoViolations();
		});
	}
});
