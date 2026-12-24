import { describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { byRole, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./Accordion.test.svelte";

// The open animation is CSS on `[data-moved]`: a panel that was open from the start must not play it
// (it grew from zero and pushed the page down on every load), one a person opens must.
describe("which panels play the open animation", () => {
	it("not the one open from the start; one a person opens, and that one again on return", async () => {
		const { container } = render(Harness, {});
		flushSync();
		const content = (trigger: HTMLElement) =>
			container.querySelector<HTMLElement>(
				`#${trigger.getAttribute("aria-controls")}`
			) as HTMLElement;
		for (const title of ["Brand", "Filters"]) {
			const trigger = byRole(container, "button", { name: title });
			expect(content(trigger).dataset.state).toBe("open");
			expect(content(trigger).hasAttribute("data-moved")).toBe(false);
		}
		for (const title of ["Shape", "Brand", "Filters", "Filters"]) {
			const trigger = byRole(container, "button", { name: title });
			const was = trigger.getAttribute("aria-expanded");
			trigger.click();
			flushSync();
			expect(trigger.getAttribute("aria-expanded")).not.toBe(was);
			expect(content(trigger).hasAttribute("data-moved")).toBe(true);
		}
	});
});
