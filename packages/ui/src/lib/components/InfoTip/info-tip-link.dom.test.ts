import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import InfoTip from "./InfoTip.svelte";

stubPopoverApi();

describe("InfoTip with a link (#2503)", () => {
	it("opens on click as a popover holding the text and the link", async () => {
		const { getByRole } = render(InfoTip, {
			content: "Average time to the first reply.",
			link: { href: "/help/metrics", label: "Learn more" },
			label: "About this metric",
		});
		const trigger = getByRole("button", { name: "About this metric" });
		expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
		await click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		const link = document.body.querySelector("a")!;
		expect(link.getAttribute("href")).toBe("/help/metrics");
		expect(link.closest("[role=dialog]")?.textContent).toContain("Average time");
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});
