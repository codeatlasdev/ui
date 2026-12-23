import { describe, expect, it, mock } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setRouter } from "../../utils/route-link.js";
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

describe("InfoTip popover trigger attributes (#2695)", () => {
	it("keeps the app's `id` and runs its `onclick` too", async () => {
		const onclick = mock();
		const { getByRole } = render(InfoTip, {
			content: "x",
			link: { href: "/help", label: "More" },
			label: "About",
			id: "metric-help",
			onclick,
		});
		const trigger = getByRole("button", { name: "About" });
		expect(trigger.id).toBe("metric-help");
		await click(trigger);
		expect(onclick).toHaveBeenCalledTimes(1);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
	});

	it("sends a plain click on its link to the app's router", async () => {
		const navigate = mock();
		setRouter({ navigate });
		try {
			const view = render(InfoTip, { link: { href: "/x", label: "More" }, label: "About" });
			await click(view.getByRole("button", { name: "About" }));
			await click(document.body.querySelector("a") as HTMLElement);
			expect(navigate).toHaveBeenCalledWith("/x");
		} finally {
			setRouter(null);
		}
	});
});
