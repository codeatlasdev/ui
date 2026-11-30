import { beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./AppShellRailOverflow.test.svelte";

const rail = () => page.getByRole("navigation", { name: "Module navigation" }).first();
const dock = () => document.querySelector(".ca-rail__dock") as HTMLElement;
const icons = () => [...document.querySelectorAll<HTMLElement>(".ca-rail__icon")];
const names = () => icons().map((b) => b.getAttribute("aria-label"));
const moreButton = () => rail().getByRole("button", { name: /^More/ });

beforeEach(() => page.viewport(1280, 400));

describe("Rail overflow 'more' (#820)", () => {
	it("moves the modules that do not fit into a More menu", async () => {
		const onNavigate = vi.fn();
		await render(Harness, { more: true, onNavigate });
		await expect.poll(() => names().some((n) => n?.startsWith("More"))).toBe(true);
		const shown = names().filter((n) => n?.startsWith("Module "));
		expect(shown.length).toBeLessThan(10);
		await moreButton().click();
		const hidden = page.getByRole("menuitem");
		await expect
			.poll(() => document.querySelectorAll("[role=menuitem]").length)
			.toBe(10 - shown.length);
		// the menu names the module with its badge and shows its shortcut
		await expect.element(page.getByRole("menuitem", { name: /Module 9, 4 unread/ })).toBeVisible();
		const item = document.querySelector("[data-shortcut]") as HTMLElement;
		expect(getComputedStyle(item, "::after").content).toBe('"G 9"');
		expect(item.getAttribute("aria-keyshortcuts")).toBe("G 9");
		await hidden.last().click();
		expect(onNavigate).toHaveBeenCalledWith("/m9/a");
	});

	it("shows every module and no More when the rail is tall enough", async () => {
		await page.viewport(1280, 900);
		await render(Harness, { more: true });
		await expect.poll(() => names().filter((n) => n?.startsWith("Module")).length).toBe(10);
		expect(names().some((n) => n?.startsWith("More"))).toBe(false);
	});

	it("marks More as current when the active module is inside it", async () => {
		await render(Harness, { more: true, pathname: "/m9/a" });
		await expect.poll(() => names().some((n) => n?.startsWith("More"))).toBe(true);
		const more = icons().find((b) => b.getAttribute("aria-label")?.startsWith("More"));
		expect(more?.getAttribute("aria-current")).toBe("page");
	});

	it("opens the menu on the keyboard and closes it with Escape", async () => {
		await render(Harness, { more: true });
		await expect.poll(() => names().some((n) => n?.startsWith("More"))).toBe(true);
		const more = icons().find((b) =>
			b.getAttribute("aria-label")?.startsWith("More")
		) as HTMLElement;
		more.focus();
		await userEvent.keyboard("{Enter}");
		await expect.poll(() => document.activeElement?.getAttribute("role")).toBe("menuitem");
		await userEvent.keyboard("{ArrowDown}");
		expect(document.activeElement?.getAttribute("role")).toBe("menuitem");
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => document.querySelector("[role=menu]:popover-open")).toBeNull();
		expect(document.activeElement).toBe(more);
	});

	it("has no accessibility violations with the menu open", async () => {
		const screen = await render(Harness, { more: true });
		await expect.poll(() => names().some((n) => n?.startsWith("More"))).toBe(true);
		await moreButton().click();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("Rail overflow 'scroll' (#820)", () => {
	it("scrolls the dock, shows a chevron and reaches the last module", async () => {
		await render(Harness);
		await expect.poll(() => dock().scrollHeight > dock().clientHeight).toBe(true);
		const down = document.querySelector(".ca-rail__scroll--down") as HTMLElement;
		await expect.element(down).toBeVisible();
		expect(document.querySelector(".ca-rail__scroll--up")).toBeNull();
		down.click();
		await expect.poll(() => dock().scrollTop).toBeGreaterThan(0);
		await expect.poll(() => document.querySelector(".ca-rail__scroll--down")).toBeNull();
		await expect
			.element(document.querySelector(".ca-rail__scroll--up") as HTMLElement)
			.toBeVisible();
	});

	it("scrolls the active module into view", async () => {
		await render(Harness, { pathname: "/m9/a" });
		const active = () => document.querySelector(".ca-rail__icon--active") as HTMLElement;
		await expect
			.poll(() => {
				const a = active().getBoundingClientRect();
				const d = dock().getBoundingClientRect();
				return a.top >= d.top - 1 && a.bottom <= d.bottom + 1;
			})
			.toBe(true);
	});

	it("shows no chevron when every module fits", async () => {
		await page.viewport(1280, 900);
		await render(Harness);
		await expect.poll(() => icons().length).toBe(10);
		expect(document.querySelector(".ca-rail__scroll")).toBeNull();
	});
});

describe("Rail keyboard (#820)", () => {
	it("enters the dock with one tab stop and moves with the arrow keys", async () => {
		await page.viewport(1280, 900);
		await render(Harness, { pathname: "/m2/a" });
		await expect.poll(() => icons().length).toBe(10);
		expect(icons().filter((b) => b.tabIndex === 0)).toHaveLength(1);
		(document.querySelector(".before") as HTMLElement).focus();
		await userEvent.tab();
		expect(document.activeElement?.getAttribute("aria-label")).toBe("Module 2");
		await userEvent.keyboard("{ArrowDown}");
		expect(document.activeElement?.getAttribute("aria-label")).toBe("Module 3");
		await userEvent.keyboard("{ArrowUp}{ArrowUp}");
		expect(document.activeElement?.getAttribute("aria-label")).toBe("Module 1");
		await userEvent.keyboard("{End}");
		expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^Module 9/);
		await userEvent.keyboard("{Home}");
		expect(document.activeElement?.getAttribute("aria-label")).toBe("Module 0");
		await userEvent.tab();
		expect(document.activeElement?.closest(".ca-rail__dock")).toBeNull();
	});

	it("draws a visible focus ring on every icon", async () => {
		await page.viewport(1280, 900);
		await render(Harness);
		await expect.poll(() => icons().length).toBe(10);
		const first = icons()[0];
		first.focus();
		await userEvent.keyboard("{ArrowDown}");
		const el = document.activeElement as HTMLElement;
		expect(el).toBe(icons()[1]);
		expect(el.matches(":focus-visible")).toBe(true);
		expect(getComputedStyle(el).outlineStyle).not.toBe("none");
	});
});

describe("Rail groups (#820)", () => {
	it("starts a group after a divider where the group changes", async () => {
		await page.viewport(1280, 900);
		await render(Harness, { grouped: true });
		await expect.poll(() => icons().length).toBe(10);
		const starts = [...document.querySelectorAll(".ca-rail__dock > li")]
			.map((li, i) => (li.classList.contains("ca-rail__li--group-start") ? i : -1))
			.filter((i) => i >= 0);
		expect(starts).toEqual([3, 7]);
		const li = document.querySelectorAll(".ca-rail__dock > li")[3];
		expect(getComputedStyle(li, "::before").height).not.toBe("auto");
	});

	it("draws no divider without groups", async () => {
		await page.viewport(1280, 900);
		await render(Harness);
		await expect.poll(() => icons().length).toBe(10);
		expect(document.querySelector(".ca-rail__li--group-start")).toBeNull();
	});
});
