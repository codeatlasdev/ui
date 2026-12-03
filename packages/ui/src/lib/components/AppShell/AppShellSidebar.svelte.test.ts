import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import Harness from "./AppShellSidebar.test.svelte";

const nav = () => page.getByRole("navigation", { name: "Section navigation" });
const main = () => document.querySelector(".ca-main") as HTMLElement;
const left = (el: Element) => Math.round(el.getBoundingClientRect().left);

describe("AppShellLayout navigation=sidebar", () => {
	it("lists every module's pages in one column; the current one is marked", async () => {
		await page.viewport(1280, 800);
		const screen = await render(Harness);
		await expect
			.element(nav().getByRole("link", { name: "Deals" }))
			.toHaveAttribute("aria-current", "page");
		// Pages of another module are there too: one map, not a panel per module.
		await expect.element(nav().getByRole("link", { name: "Billing" })).toBeVisible();
		// A section inside a module keeps its own heading.
		await expect.element(nav().getByRole("link", { name: "Promotions" })).toBeVisible();
		// A one-page module is a link, not a group of one.
		await expect.element(nav().getByRole("link", { name: "Home" })).toBeVisible();
		expect(nav().getByRole("button", { name: "Home" }).query()).toBeNull();
		// The content starts where the sidebar ends.
		const aside = document.querySelector(".ca-sidenav") as HTMLElement;
		expect(left(main()) >= Math.round(aside.getBoundingClientRect().right) - 1).toBe(true);
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a group folds and unfolds from its heading", async () => {
		await page.viewport(1280, 800);
		await render(Harness);
		const settings = nav().getByRole("button", { name: "Settings" });
		await expect.element(settings).toHaveAttribute("aria-expanded", "true");
		await settings.click();
		await expect.element(settings).toHaveAttribute("aria-expanded", "false");
		await expect.element(nav().getByRole("link", { name: "Billing" })).not.toBeInTheDocument();
		await settings.click();
		await expect.element(nav().getByRole("link", { name: "Billing" })).toBeVisible();
	});

	it("collapses to the rail with its button and [, and the content follows", async () => {
		await page.viewport(1280, 800);
		const screen = await render(Harness);
		const wide = left(main());
		await page.getByRole("button", { name: "Close navigation" }).click();
		await expect.element(page.getByRole("button", { name: "Open navigation" })).toBeVisible();
		await expect.poll(() => left(main())).toBeLessThan(wide);
		await expect.poll(() => left(main())).toBe(52);
		// The rail keeps every module one click away.
		await expect
			.element(
				page
					.getByRole("navigation", { name: "Module navigation" })
					.getByRole("button", { name: "Settings" })
			)
			.toBeVisible();
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await userEvent.keyboard("[[");
		await expect.element(page.getByRole("button", { name: "Close navigation" })).toBeVisible();
		await expect.poll(() => left(main())).toBe(wide);
	});

	it("collapsed, a rail module navigates to its first page", async () => {
		await page.viewport(1280, 800);
		const onNavigate = vi.fn();
		await render(Harness, { onNavigate });
		await page.getByRole("button", { name: "Close navigation" }).click();
		await page
			.getByRole("navigation", { name: "Module navigation" })
			.getByRole("button", { name: "Settings" })
			.click();
		expect(onNavigate).toHaveBeenCalledWith("/settings/team");
	});

	it("inset: the content is its own rounded sheet inset from the window", async () => {
		await page.viewport(1280, 800);
		await render(Harness);
		const body = document.querySelector(".ca-shell__body") as HTMLElement;
		expect(Number.parseFloat(getComputedStyle(body).borderTopLeftRadius)).toBeGreaterThan(0);
		expect(Math.round(body.getBoundingClientRect().top)).toBeGreaterThan(0);
		expect(Math.round(innerWidth - body.getBoundingClientRect().right)).toBeGreaterThan(0);
	});

	it("flush: one plane, the content touches the window edges", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { surface: "flush" });
		const body = document.querySelector(".ca-shell__body") as HTMLElement;
		expect(getComputedStyle(body).borderTopLeftRadius).toBe("0px");
		expect(Math.round(body.getBoundingClientRect().top)).toBe(0);
	});

	it("floating: the sidebar is a card off the window edges", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { surface: "floating" });
		const side = document.querySelector(".ca-sidebar") as HTMLElement;
		expect(left(side)).toBeGreaterThan(0);
		expect(Number.parseFloat(getComputedStyle(side).borderTopLeftRadius)).toBeGreaterThan(0);
		expect(left(main())).toBeGreaterThan(Math.round(side.getBoundingClientRect().right));
	});

	it("phone: no sidebar, the bottom navigation takes over", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness);
		expect(getComputedStyle(document.querySelector(".ca-sidebar") as HTMLElement).display).toBe(
			"none"
		);
		await expect.element(page.getByRole("navigation", { name: "Module navigation" })).toBeVisible();
		const body = document.querySelector(".ca-shell__body") as HTMLElement;
		expect(getComputedStyle(body).borderTopLeftRadius).toBe("0px");
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
