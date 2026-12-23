import { describe, expect, it } from "bun:test";
import { tick } from "svelte";
import { press, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import NavTooltip from "./NavTooltip.svelte";
import PanelNavItem from "./PanelNavItem.svelte";

const item = {
	id: "cash",
	label: "Cash flow",
	icon: (() => {}) as never,
	path: "/cash",
	description: "Money in and out by day",
	shortcut: "G C",
};

describe("panel row description and shortcut", () => {
	it("describes the link with the description and shows the shortcut", () => {
		const { container } = render(PanelNavItem, { item, isActive: false, href: "/cash" });
		const link = container.querySelector("a") as HTMLAnchorElement;
		const id = link.getAttribute("aria-describedby") ?? "missing";
		expect(container.querySelector(`[id="${id}"]`)?.textContent).toBe(item.description);
		expect(link.querySelector("kbd")?.textContent).toContain("G C");
		// The second line of a touch screen: hidden from assistive tech, which reads the description once.
		const line = link.querySelector(".ca-nav-item__description");
		expect([line?.textContent, line?.getAttribute("aria-hidden")]).toEqual([
			item.description,
			"true",
		]);
	});

	it("shows the description on keyboard focus and hides it on Escape", async () => {
		const row = render(PanelNavItem, { item, isActive: false, href: "/cash" }).container;
		render(NavTooltip, { dock: row });
		await tick();
		row.querySelector("a")?.focus();
		await tick();
		expect(document.querySelector("[role=tooltip]")?.textContent).toContain(item.description);
		await press(row.querySelector("a") as HTMLElement, "Escape");
		expect(
			document.querySelector("[role=tooltip]:popover-open, [role=tooltip][data-state=open]")
		).toBeNull();
	});
});
