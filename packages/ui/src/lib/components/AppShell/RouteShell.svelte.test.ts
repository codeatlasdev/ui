import { beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { settled } from "../../../../tests/settled";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./RouteShell.test.svelte";

type Api = {
	go: (p: string) => void;
	rename: (t: string) => void;
	allow: (v: boolean) => void;
	backCount: () => number;
	navigate: (p: string) => Promise<void>;
};
const api = (s: { component: unknown }) => s.component as Api;
const header = () => document.querySelector<HTMLElement>(".ca-mobile-header") as HTMLElement;
const content = () => document.querySelector<HTMLElement>(".ca-shell__content") as HTMLElement;
const bar = () => page.getByRole("navigation", { name: "Module navigation" });
const here = () => document.querySelector("[data-testid=page]")?.textContent;

beforeEach(() => sessionStorage.removeItem("ca-tab-memory"));

describe("RouteHeader (#1180 #1103)", () => {
	it("follows a renamed route title", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, {});
		await expect.element(page.getByRole("banner").getByText("Propostas")).toBeVisible();
		api(screen).rename("Orçamentos");
		await expect.poll(() => header().textContent).toContain("Orçamentos");
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("shows a 44px Back in place of the brand below a tab root", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { start: "/propostas/12" });
		const back = page.getByRole("button", { name: "Back" });
		await expect.element(back).toBeVisible();
		const r = back.element().getBoundingClientRect();
		expect([Math.round(r.width), Math.round(r.height)]).toEqual([44, 44]);
		expect(header().querySelector("[data-testid=brand]")).toBeNull();
		expect(header().textContent).toContain("Proposta 12");
		await back.click();
		expect(api(screen).backCount()).toBe(1);
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a pushed screen hides the bottom bar in the same render, and its space", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { start: "/propostas", pushed: true });
		await expect.element(bar()).toBeVisible();
		api(screen).go("/propostas/12");
		await settled();
		expect(bar().query()).toBeNull();
		expect(getComputedStyle(content().closest(".ca-main") as HTMLElement).paddingBottom).toBe(
			"0px"
		);
		api(screen).go("/propostas");
		await settled();
		await expect.element(bar()).toBeVisible();
	});

	it("keeps a photo beside Back on a detail header", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { start: "/propostas/12" });
		await expect.element(page.getByRole("button", { name: "Back" })).toBeVisible();
		const photo = page.getByTestId("photo").element();
		const back = page.getByRole("button", { name: "Back" }).element();
		expect(photo.getBoundingClientRect().left).toBeGreaterThanOrEqual(
			back.getBoundingClientRect().right
		);
		expect(header().querySelector("[data-testid=brand]")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("keeps the brand and no Back on a tab root", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, {});
		expect(header().querySelector("[data-testid=brand]")).not.toBeNull();
		expect(header().querySelector("button")).toBeNull();
	});

	it("names Back from backLabel", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { start: "/propostas/12", backLabel: "Voltar às propostas" });
		await expect.element(page.getByRole("button", { name: "Voltar às propostas" })).toBeVisible();
	});

	it("shows the create plus only while can is true", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, {});
		const plus = page.getByRole("link", { name: "Nova proposta" });
		await expect.element(plus).toHaveAttribute("href", "/propostas/nova");
		await plus.click();
		await expect.poll(here).toBe("/propostas/nova");
		api(screen).go("/propostas");
		api(screen).allow(false);
		await expect.poll(() => header().querySelector("a")).toBeNull();
		api(screen).allow(true);
		await expect.poll(() => header().querySelector("a")).not.toBeNull();
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("tab memory in the bottom nav (#1104)", () => {
	it("returns to the last screen of a tab with its scroll", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, {});
		api(screen).go("/propostas/12");
		await expect.poll(here).toBe("/propostas/12");
		content().scrollTop = 300;
		await bar().getByRole("button", { name: "Clientes" }).click();
		await expect.poll(here).toBe("/clientes");
		await bar().getByRole("button", { name: "Propostas" }).click();
		await expect.poll(here).toBe("/propostas/12");
		await expect.poll(() => content().scrollTop).toBe(300);
		await settled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("goes to the root on the active tab, then scrolls to the top", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, {});
		api(screen).go("/propostas/12");
		await expect.poll(here).toBe("/propostas/12");
		await bar().getByRole("button", { name: "Propostas" }).click();
		await expect.poll(here).toBe("/propostas");
		content().scrollTop = 200;
		await bar().getByRole("button", { name: "Propostas" }).click();
		await expect.poll(() => content().scrollTop).toBe(0);
		expect(here()).toBe("/propostas");
	});
});
