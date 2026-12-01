import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { pointer } from "../../../../tests/pointer";
import { settled } from "../../../../tests/settled";
import Harness from "./AppShellBars.test.svelte";

const header = () => document.querySelector(".ca-mobile-header") as HTMLElement;
const inner = () => document.querySelector(".ca-mobile-header__inner") as HTMLElement;
const bar = () => document.querySelector(".ca-action-bar") as HTMLElement;
const barButtons = () =>
	[...document.querySelectorAll<HTMLElement>(".ca-action-bar__list > li > button")].map((b) =>
		b.getAttribute("aria-label")
	);
const rail = (i: number) =>
	document.querySelector<HTMLElement>(`.ca-rail__icon[data-ca-i="${i}"]`) as HTMLElement;
const tip = () => document.querySelector<HTMLElement>('[role="tooltip"]');

describe("ActionBar in the mobile header (#736)", () => {
	it("fits twelve tools on a 390px phone without overflowing the bar", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness, { header: "actions" });
		await expect.poll(() => barButtons().includes("More actions")).toBe(true);
		// every tool is either a button on the bar or a row of the menu, none is lost
		expect(inner().scrollWidth).toBeLessThanOrEqual(inner().clientWidth);
		expect(barButtons().length).toBeLessThan(13);
		const title = document.querySelector(".ca-mobile-header__title") as HTMLElement;
		expect(title.clientWidth).toBeGreaterThan(0);
		expect(document.querySelector(".avatar")).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("pushes the rest into one More actions menu and runs the row's action", async () => {
		await page.viewport(390, 844);
		const onAction = vi.fn();
		await render(Harness, { header: "actions", onAction });
		await expect.poll(() => barButtons().includes("More actions")).toBe(true);
		const onBar = barButtons().filter((n) => n !== "More actions");
		await page.getByRole("button", { name: "More actions" }).click();
		const rows = [...document.querySelectorAll('[role="menuitem"]')].map((r) =>
			r.textContent?.trim()
		);
		expect(rows.length + onBar.length).toBe(12);
		expect(rows.every((r) => r && !onBar.includes(r))).toBe(true);
		await page.getByRole("menuitem", { name: rows[0] as string }).click();
		expect(onAction).toHaveBeenCalledTimes(1);
	});

	it("shows every action and no More when there is room", async () => {
		await page.viewport(1280, 800);
		await page.viewport(880, 800);
		await render(Harness, { header: "actions" });
		await expect.poll(() => barButtons().length).toBe(12);
		expect(barButtons()).not.toContain("More actions");
		expect(bar().getBoundingClientRect().width).toBeGreaterThan(0);
	});
});

describe("RailTooltip (#1168)", () => {
	it("opens on hover with the full label, the shortcut and the description, 192px at most", async () => {
		await page.viewport(1280, 800);
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		try {
			await render(Harness, { tooltips: true });
			pointer(rail(0), "pointermove");
			expect(tip()).toBeNull();
			await vi.advanceTimersByTimeAsync(399);
			expect(tip()).toBeNull();
			await vi.advanceTimersByTimeAsync(2);
		} finally {
			vi.useRealTimers();
		}
		await expect.poll(() => tip()?.textContent).toContain("Shared inbox");
		expect(tip()?.textContent).toContain("Everything your team has to answer today");
		expect(tip()?.querySelector("kbd")?.textContent).toBe("G I");
		expect(tip()?.getBoundingClientRect().width).toBeLessThanOrEqual(192);
		expect(rail(0).getAttribute("aria-describedby")).toBe(tip()?.id);
		expect(await checkA11y(tip() as HTMLElement)).toHaveNoViolations();
	});

	it("opens at once on keyboard focus and closes on Escape and on blur", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { tooltips: true });
		rail(0).focus();
		await expect.poll(() => tip()?.textContent).toContain("Shared inbox");
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => tip()).toBeNull();
		rail(0).blur();
		rail(1).focus();
		await expect.poll(() => tip()?.textContent).toContain("Home");
		rail(1).blur();
		await expect.poll(() => tip()).toBeNull();
	});

	it("never opens for touch, drops the browser title and keeps the name in aria-label", async () => {
		await page.viewport(1280, 800);
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		try {
			await render(Harness, { tooltips: true });
			rail(0).dispatchEvent(
				new PointerEvent("pointermove", { pointerType: "touch", bubbles: true })
			);
			await vi.advanceTimersByTimeAsync(2000);
			expect(tip()).toBeNull();
		} finally {
			vi.useRealTimers();
		}
		expect(rail(0).hasAttribute("title")).toBe(false);
		expect(rail(0).getAttribute("aria-label")).toBe("Inbox");
	});

	it("without the prop the rail keeps its title and opens no tooltip", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { tooltips: false });
		expect(rail(0).getAttribute("title")).toBe("Shared inbox");
		rail(0).focus();
		await settled();
		expect(tip()).toBeNull();
	});
});

describe("LargeTitleHeader (#1107)", () => {
	const scroller = () => document.querySelector(".ca-shell__content") as HTMLElement;
	const wrap = () => document.querySelector(".ca-large-title") as HTMLElement;
	const progress = () => Number.parseFloat(wrap().style.getPropertyValue("--ca-title-progress"));
	const title = () => document.querySelector(".ca-mobile-header__title") as HTMLElement;
	/** Alpha of the hairline (the inset box-shadow under the bar): 0 is invisible. */
	const hairline = () => {
		const m = getComputedStyle(wrap()).boxShadow.match(/\/ ([\d.]+)\)/);
		return m ? Number(m[1]) : 1;
	};

	it("at scrollTop 0: progress 0, no hairline, no title in the bar", async () => {
		await page.viewport(390, 844);
		const screen = await render(Harness, { header: "large" });
		await settled();
		expect(progress()).toBe(0);
		expect(wrap().hasAttribute("data-ca-blur-layer")).toBe(false);
		expect(wrap().dataset.title).toBe("hidden");
		expect(getComputedStyle(title()).visibility).toBe("hidden");
		expect(hairline()).toBe(0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("scrolled past the title: progress 1, hairline, blur layer and the small title", async () => {
		await page.viewport(390, 844);
		await render(Harness, { header: "large" });
		await settled();
		scroller().scrollTop = 600;
		await expect.poll(progress).toBe(1);
		expect(wrap().dataset.caBlurLayer).toBe("chrome");
		expect(wrap().dataset.title).toBe("shown");
		expect(getComputedStyle(title()).visibility).toBe("visible");
		expect(hairline()).toBeGreaterThan(0);
	});

	it("is partway while the title is still on screen: hairline starts, title waits", async () => {
		await page.viewport(390, 844);
		await render(Harness, { header: "large" });
		await settled();
		const h1 = document.querySelector("h1") as HTMLElement;
		const end = h1.getBoundingClientRect().bottom - scroller().getBoundingClientRect().top;
		scroller().scrollTop = Math.round(end / 2);
		await expect.poll(progress).toBeGreaterThan(0.2);
		expect(progress()).toBeLessThan(1);
		expect(wrap().hasAttribute("data-ca-blur-layer")).toBe(true);
		expect(wrap().dataset.title).toBe("hidden");
	});

	it("a page without an h1 keeps the title in the bar", async () => {
		await page.viewport(390, 844);
		await render(Harness, { header: "large", withH1: false });
		await settled();
		expect(wrap().dataset.title).toBe("shown");
		expect(getComputedStyle(title()).visibility).toBe("visible");
		expect(title().textContent).toBe("Inbox");
	});
});

describe("AppShellLayout context slot (#1462)", () => {
	it("sits at the top of the panel and is the title of the mobile header", async () => {
		await page.viewport(1280, 800);
		const onContext = vi.fn();
		const screen = await render(Harness, { withContext: true, onContext });
		const inPanel = document.querySelector(".ca-panel__context") as HTMLElement;
		expect(inPanel.textContent).toContain("Acme Corp");
		const panel = document.querySelector(".ca-panel") as HTMLElement;
		expect(inPanel.getBoundingClientRect().top - panel.getBoundingClientRect().top).toBeLessThan(
			16
		);
		await page
			.getByRole("button", { name: /Acme Corp/ })
			.first()
			.click();
		expect(onContext).toHaveBeenCalledTimes(1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await page.viewport(390, 844);
		const mobile = document.querySelector(
			".ca-mobile-header__title .ca-shell-context"
		) as HTMLElement;
		expect(mobile).not.toBeNull();
		expect(
			getComputedStyle(mobile.querySelector(".ca-shell-context__caption") as HTMLElement).display
		).toBe("none");
	});

	it("elevated draws a warning band with words, not colour alone", async () => {
		await page.viewport(1280, 800);
		const screen = await render(Harness, { withContext: true, elevated: true });
		const band = document.querySelector(".ca-panel .ca-shell-context__band") as HTMLElement;
		expect(band.textContent).toBe("Admin mode");
		expect(band.getAttribute("role")).toBe("status");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a context that is not elevated has no band, even with a band label", async () => {
		await page.viewport(1280, 800);
		await render(Harness, { withContext: true, elevated: false });
		expect(document.querySelector(".ca-shell-context__band")).toBeNull();
	});

	it("without context nothing is added", async () => {
		await page.viewport(1280, 800);
		await render(Harness, {});
		expect(document.querySelector(".ca-panel__context")).toBeNull();
	});
});
