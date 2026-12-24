import { describe, expect, it, jest } from "bun:test";
import { mount, tick, unmount } from "svelte";
import { track } from "../../../../tests/_helpers/dom-layer/mounted.ts";
import { press, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import NavTooltip from "./NavTooltip.svelte";
import PanelNavItem from "./PanelNavItem.svelte";

const withTooltip = new Map([["appshell-nav-extras", { itemTooltip: NavTooltip }]]);

const item = {
	id: "cash",
	label: "Cash flow",
	icon: (() => {}) as never,
	path: "/cash",
	description: "Money in and out by day",
	shortcut: "G C",
};

const props = { item, isActive: false, href: "/cash" };

/** A row and, beside it as in the shell, the hint that listens on their parent. */
const rowWithHint = (hint = {}) => {
	const { container } = render(PanelNavItem, props, withTooltip);
	const tooltip = mount(NavTooltip, { target: container, props: hint });
	track(() => void unmount(tooltip));
	return container;
};

describe("panel row description and shortcut", () => {
	it("describes the link with the description and shows the shortcut", () => {
		const { container } = render(PanelNavItem, props, withTooltip);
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

	it("shows neither without panelItemTooltip", () => {
		const { container } = render(PanelNavItem, props);
		expect(container.querySelector("kbd, .ca-nav-item__description")).toBeNull();
		expect(container.querySelector("a")?.hasAttribute("aria-describedby")).toBe(false);
	});

	it("opens again on the row the pointer left", async () => {
		const row = rowWithHint({ delay: 1 });
		await tick();
		const link = row.querySelector("a") as HTMLAnchorElement;
		const open = () =>
			link.getAttribute("aria-describedby") &&
			document.querySelector("[role=tooltip]:popover-open, [role=tooltip][data-state=open]");
		const hover = async () => {
			link.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }));
			jest.advanceTimersByTime(20);
			await tick();
		};
		jest.useFakeTimers();
		await hover();
		expect(open()).toBeTruthy();
		row.dispatchEvent(new PointerEvent("pointerleave"));
		await tick();
		await hover();
		expect(open()).toBeTruthy();
		jest.useRealTimers();
	});

	it("shows the description on keyboard focus and hides it on Escape", async () => {
		const row = rowWithHint();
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
