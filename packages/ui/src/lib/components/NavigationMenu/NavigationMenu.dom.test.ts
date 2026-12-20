import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./NavigationMenu.test.svelte";

stubPopoverApi();

const iconOf = (el: Element) =>
	el.querySelector(".ca-navmenu__icon, .ca-navmenu__block")?.className;

describe("NavigationMenu pill icons (#1819)", () => {
	it("draws a top-level link's icon like a group's, and the block only inside a panel", async () => {
		const { container } = render(Harness);
		const home = byRole(container, "link", { name: "Home" });
		const sales = byRole(container, "button", { name: "Sales" });
		expect(iconOf(home)).toBe(iconOf(sales));
		await click(sales);
		const leads = await until(() => byRole(document.body, "link", { name: /Leads/ }));
		expect(iconOf(leads)).toBe("ca-navmenu__block");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
