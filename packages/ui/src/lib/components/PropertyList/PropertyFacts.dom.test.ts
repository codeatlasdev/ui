import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Facts from "./PropertyFacts.test.svelte";

describe("PropertyList facts (#2526)", () => {
	it("is named without a heading, takes text values, a tone and a tip", async () => {
		const { container } = render(Facts);
		const list = container.querySelector("section")!;
		expect(list.getAttribute("aria-label")).toBe("Balance");
		expect(list.hasAttribute("aria-labelledby")).toBe(false);
		expect(container.querySelector("header")).toBeNull();
		const [overdue, plate] = [...container.querySelectorAll(".ca-property-row")];
		expect(overdue!.getAttribute("data-tone")).toBe("danger");
		// The tip is beside the label, outside the row's name.
		expect(overdue!.querySelector("dt [id$='-label']")?.textContent?.trim()).toBe("Overdue");
		expect(overdue!.querySelector("dt button")?.textContent).toBe("About overdue");
		expect(plate!.querySelector("dd")?.textContent?.trim()).toBe("ABC-1234");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
