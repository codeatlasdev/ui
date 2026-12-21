import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./TopNavMenu.test.svelte";

stubPopoverApi();

describe("TopNav children (#1818)", () => {
	it("holds a NavigationMenu of grouped pills in place of the module links", async () => {
		const { container } = render(Harness);
		const bar = container.querySelector(".ca-top-nav") as HTMLElement;
		const menu = byRole(bar, "navigation", { name: "Main" });
		expect(bar.querySelector(".ca-top-nav__link")).toBeNull();
		await click(byRole(menu, "button", { name: "Sales" }));
		const leads = await until(() => byRole(document.body, "link", { name: /Leads/ }));
		const pipeline = byRole(document.body, "group", { name: "Pipeline" });
		expect(pipeline.contains(leads)).toBe(true);
		// The bar and its panel: happy-dom applies no CSS, so the rail the media queries hide would be a landmark beside it.
		expect(await checkA11y(bar)).toHaveNoViolations();
		expect(await checkA11y(pipeline)).toHaveNoViolations();
	});
});
