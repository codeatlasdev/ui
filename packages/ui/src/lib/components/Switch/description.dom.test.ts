import { describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Switch from "./Switch.svelte";

describe("Switch description (#2698)", () => {
	it("describes the switch without naming it", async () => {
		const { container } = render(Switch, { label: "Alerts", description: "By e-mail" } as never);
		const input = container.querySelector("input")!;
		const id = input.getAttribute("aria-describedby")!;
		expect(document.getElementById(id)?.textContent).toBe("By e-mail");
		expect(input.labels?.[0]?.textContent?.trim()).toBe("Alerts");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
