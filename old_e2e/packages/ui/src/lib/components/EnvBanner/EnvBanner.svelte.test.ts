import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { VIEWPORTS } from "../../../../tests/viewports";
import { setLocale } from "../../i18n/index.js";
import Harness from "./EnvBanner.test.svelte";

afterEach(() => setLocale("en"));

const banner = (c: HTMLElement) => q(c, ".ca-env-banner");

describe("EnvBanner (#1165)", () => {
	it("shows its label after mount", async () => {
		const screen = await render(Harness);
		await expect.element(screen.getByText("Staging")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("passes a click through to what is under it", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onheaderclick = vi.fn();
		const screen = await render(Harness, { onheaderclick });
		const el = banner(document.body);
		expect(getComputedStyle(el).pointerEvents).toBe("none");
		const r = el.getBoundingClientRect();
		// What the browser finds at the banner's centre is not the banner.
		expect(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)).not.toBe(el);
		await screen.getByRole("button", { name: "Menu" }).click();
		expect(onheaderclick).toHaveBeenCalledOnce();
	});

	it("stays clear of the header at 390x844, also after scrolling", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness);
		const header = q(screen.container, "[data-testid=header]");
		for (const y of [0, 400]) {
			window.scrollTo(0, y);
			const h = header.getBoundingClientRect();
			const b = banner(document.body).getBoundingClientRect();
			expect(b.top, `scrollY ${y}`).toBeGreaterThanOrEqual(h.bottom);
			expect(b.bottom).toBeLessThanOrEqual(window.innerHeight);
			expect(b.right).toBeLessThanOrEqual(window.innerWidth);
		}
	});
});

describe("TestAccountBanner (#1165)", () => {
	it("says Test account", async () => {
		const screen = await render(Harness, { kind: "test" });
		await expect.element(screen.getByText("Test account")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("follows the locale", async () => {
		setLocale("pt-BR");
		const screen = await render(Harness, { kind: "test" });
		await expect.element(screen.getByText("Conta de teste")).toBeVisible();
	});
});
