import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Harness from "./NavigationMenuPanel.test.svelte";

const trigger = (name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });
const link = (name: string) => page.getByRole("link", { name: new RegExp(`^${name}`) });
const panel = () => document.querySelector(".ca-navmenu-panel") as HTMLElement;
const list = () => document.querySelector(".ca-navmenu__list") as HTMLElement;

afterEach(() => {
	vi.useRealTimers();
});

describe("NavigationMenu bar items", () => {
	it("a group button shows its icon, a count and the current group", async () => {
		const screen = await render(Harness, { variant: "default" });
		const sales = trigger("Sales");
		await expect.element(sales).toHaveAttribute("aria-current", "true");
		await expect.element(sales).toHaveAttribute("data-current", "");
		expect(sales.element().querySelector(".ca-navmenu__icon svg")).not.toBeNull();
		expect(sales.element().querySelector(".ca-navmenu__badge")?.textContent).toBe("4");
		await expect.element(page.getByRole("button", { name: "Sales 4", exact: true })).toBeVisible();
		expect(trigger("Support").element().hasAttribute("aria-current")).toBe(false);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a panel link shows an icon block, a count and a filled current block", async () => {
		await render(Harness, { variant: "default" });
		await trigger("Sales").click();
		await expect.element(link("Deals")).toBeVisible();
		await settled();
		const deals = link("Deals").element();
		expect(deals.getAttribute("aria-current")).toBe("page");
		const block = deals.querySelector(".ca-navmenu__block") as HTMLElement;
		expect(block.getAttribute("aria-hidden")).toBe("true");
		const other = link("Inbox").element().querySelector(".ca-navmenu__block") as HTMLElement;
		expect(getComputedStyle(block).backgroundColor).not.toBe(
			getComputedStyle(other).backgroundColor
		);
		expect(link("Inbox").element().querySelector(".ca-navmenu__badge")?.textContent).toBe("7");
		await expect.element(page.getByRole("link", { name: /^Inbox.*7 waiting$/ })).toBeVisible();
		const badge = link("Inbox").element().querySelector(".ca-navmenu__badge") as HTMLElement;
		expect(badge.dataset.tone).toBe("error");
		expect(getComputedStyle(badge).backgroundColor).not.toBe(
			getComputedStyle(
				trigger("Sales").element().querySelector(".ca-navmenu__badge") as HTMLElement
			).backgroundColor
		);
		expect(await checkA11y(panel())).toHaveNoViolations();
	});

	it("pill: a toned badge on the current group keeps its tone", async () => {
		await render(Harness, { currentTone: "error" });
		const badge = trigger("Sales").element().querySelector(".ca-navmenu__badge") as HTMLElement;
		const plain = document.createElement("span");
		plain.className = "ca-navmenu__badge";
		plain.dataset.tone = "error";
		document.body.append(plain);
		expect(getComputedStyle(badge).backgroundColor).toBe(getComputedStyle(plain).backgroundColor);
		plain.remove();
	});

	it("labels=current: only the current group shows its text; the others keep it as their name", async () => {
		const screen = await render(Harness, { labels: "current" });
		const text = (el: Element) =>
			[...el.querySelectorAll(".ca-navmenu__label")].map((n) => n.getBoundingClientRect().width);
		expect(text(trigger("Sales").element())[0]).toBeGreaterThan(8);
		expect(text(trigger("Support").element())[0]).toBeLessThanOrEqual(1);
		expect(text(link("Home").element())[0]).toBeLessThanOrEqual(1);
		await expect.element(page.getByRole("button", { name: "Support", exact: true })).toBeVisible();
		await expect.element(page.getByRole("link", { name: "Home", exact: true })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("sections are named groups with a title and sit in two columns", async () => {
		await render(Harness, { variant: "default" });
		await trigger("Sales").click();
		await expect.element(link("Deals")).toBeVisible();
		await settled();
		const funnel = page.getByRole("group", { name: "Funnel" }).element();
		const offers = page.getByRole("group", { name: "Offers" }).element();
		expect(funnel.contains(link("Deals").element())).toBe(true);
		const a = funnel.getBoundingClientRect();
		const b = offers.getBoundingClientRect();
		expect(Math.abs(a.top - b.top)).toBeLessThan(2);
		expect(b.left).toBeGreaterThanOrEqual(a.right - 1);
	});

	it("columns=1 stacks the sections and a single section stays one column", async () => {
		await render(Harness, { variant: "default", columns: 1 });
		await trigger("Sales").click();
		await expect.element(link("Deals")).toBeVisible();
		await settled();
		const a = page.getByRole("group", { name: "Funnel" }).element().getBoundingClientRect();
		const b = page.getByRole("group", { name: "Offers" }).element().getBoundingClientRect();
		expect(b.top).toBeGreaterThanOrEqual(a.bottom - 1);
		await userEvent.keyboard("{Escape}");
		await trigger("Support").click();
		await expect.element(link("Tickets")).toBeVisible();
		await settled();
		expect(getComputedStyle(panel()).display).toBe("flex");
	});

	it("pill: panels center under the whole bar, in the same place for every group", async () => {
		await render(Harness);
		await trigger("Sales").click();
		await expect.element(link("Deals")).toBeVisible();
		await settled();
		const l = list().getBoundingClientRect();
		const p = panel().getBoundingClientRect();
		expect(Math.abs(p.left + p.width / 2 - (l.left + l.width / 2))).toBeLessThan(1.5);
		expect(p.top).toBeGreaterThanOrEqual(l.bottom + 8);
		const top = p.top;
		await trigger("Support").click();
		await expect.element(link("Tickets")).toBeVisible();
		await settled();
		const q = panel().getBoundingClientRect();
		expect(Math.abs(q.top - top)).toBeLessThan(1.5);
		expect(Math.abs(q.left + q.width / 2 - (l.left + l.width / 2))).toBeLessThan(1.5);
	});

	it("pill: a bar at the window edge keeps its panel inside the window", async () => {
		await render(Harness, { edge: true });
		await trigger("Sales").click();
		await expect.element(link("Deals")).toBeVisible();
		await settled();
		const p = panel().getBoundingClientRect();
		expect(p.left).toBeGreaterThanOrEqual(8 - 0.5);
		expect(p.right).toBeLessThanOrEqual(window.innerWidth - 8 + 0.5);
	});

	it("pill: switching groups gives the new panel no entrance animation", async () => {
		await render(Harness);
		await trigger("Sales").click();
		await expect.element(link("Deals")).toBeVisible();
		await settled();
		expect(getComputedStyle(panel()).animationName).not.toBe("none");
		await trigger("Support").click();
		await expect.element(link("Tickets")).toBeVisible();
		await expect.element(link("Deals")).not.toBeInTheDocument();
		expect(getComputedStyle(panel()).animationName).toBe("none");
	});

	it("pill: Escape closes the panel and returns focus to the group's button", async () => {
		await render(Harness);
		trigger("Support").element().focus();
		await userEvent.keyboard("{ArrowDown}");
		await expect.element(link("Tickets")).toHaveFocus();
		await userEvent.keyboard("{Escape}");
		await expect.element(link("Tickets")).not.toBeInTheDocument();
		await expect.element(trigger("Support")).toHaveFocus();
	});

	it("pill: the current group is filled and the bar has no accessibility violations", async () => {
		const screen = await render(Harness);
		const current = getComputedStyle(trigger("Sales").element()).backgroundColor;
		const plain = getComputedStyle(trigger("Support").element()).backgroundColor;
		expect(current).not.toBe(plain);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await trigger("Sales").click();
		await expect.element(link("Deals")).toBeVisible();
		await settled();
		expect(await checkA11y(panel())).toHaveNoViolations();
	});

	it("pill: in a box narrower than the bar it scrolls inside itself, never widening the page (#1744)", async () => {
		await page.viewport(375, 760);
		await render(Harness, { narrow: true });
		const box = (document.querySelector(".bar") as HTMLElement).getBoundingClientRect();
		const bar = list().getBoundingClientRect();
		expect(bar.right).toBeLessThanOrEqual(box.right + 0.5);
		expect(bar.left).toBeGreaterThanOrEqual(box.left - 0.5);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
		// Every group stays reachable: the bar scrolls to its last item.
		expect(list().scrollWidth).toBeGreaterThan(list().clientWidth);
		await trigger("Support").click();
		await expect.element(link("Tickets")).toBeVisible();
	});

	// #1750: the bar scrolls with no scrollbar; the edge that still hides groups fades, as a wide table's does (#1344).
	it("pill: the edge that hides groups fades, and nothing fades when every group fits", async () => {
		const fade = () =>
			["--ca-scroll-fade-start", "--ca-scroll-fade-end"].map((p) =>
				Number.parseFloat(getComputedStyle(list()).getPropertyValue(p))
			);
		await page.viewport(375, 760);
		const screen = await render(Harness, { narrow: true });
		expect(getComputedStyle(list()).maskImage).toContain("linear-gradient");
		await expect.poll(() => fade()[1]).toBeGreaterThan(0);
		expect(fade()[0]).toBe(0);
		list().scrollLeft = list().scrollWidth;
		await expect.poll(() => fade()[1]).toBe(0);
		expect(fade()[0]).toBeGreaterThan(0);
		screen.unmount();
		await page.viewport(1280, 800);
		await render(Harness, {});
		// Two frames, not `settled()`: it jumps running animations to their end, the scroll cue's included.
		for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
		expect(list().scrollWidth).toBeLessThanOrEqual(list().clientWidth);
		expect(fade()).toEqual([0, 0]);
	});
});
