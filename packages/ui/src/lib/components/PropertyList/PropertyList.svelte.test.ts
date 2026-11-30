import { describe, expect, it } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./PropertyList.test.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

describe("PropertyList (#1053)", () => {
	it("is a definition list; an editable row is a button named label and value", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		expect(document.querySelectorAll("dl > div > dt").length).toBe(4);
		await expect
			.element(screen.getByRole("button", { name: "Stage Meeting booked" }))
			.toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Owner Ana Souza" })).toBeVisible();
		expect(screen.getByRole("button", { name: /^Created by/ }).elements()).toHaveLength(0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a choice opens a named dialog; picking saves, closes and returns focus", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const saved: unknown[] = [];
		const screen = await render(Harness, { saved });
		const row = screen.getByRole("button", { name: "Stage Meeting booked" });
		await row.click();
		await expect.element(screen.getByRole("dialog", { name: "Stage" })).toBeVisible();
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await screen.getByRole("button", { name: "Won" }).click();
		await expect.poll(() => saved).toEqual(["Won"]);
		await expect.poll(() => screen.getByRole("dialog").elements().length).toBe(0);
		await expect.element(screen.getByRole("button", { name: "Stage Won" })).toHaveFocus();
	});

	it("Esc closes the editor without saving and returns focus to the row", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const saved: unknown[] = [];
		const screen = await render(Harness, { saved });
		await screen.getByRole("button", { name: "Stage Meeting booked" }).click();
		await expect.element(screen.getByRole("dialog")).toBeVisible();
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => screen.getByRole("dialog").elements().length).toBe(0);
		await expect
			.element(screen.getByRole("button", { name: "Stage Meeting booked" }))
			.toHaveFocus();
		expect(saved).toEqual([]);
	});

	it("an inline editor replaces the value in the row; Enter saves, Esc cancels", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const saved: unknown[] = [];
		const screen = await render(Harness, { saved });
		await screen.getByRole("button", { name: "Owner Ana Souza" }).click();
		const field = screen.getByRole("textbox", { name: "Owner name" });
		await expect.element(field).toBeVisible();
		await expect.poll(() => screen.getByRole("dialog").elements().length).toBe(0);
		await userEvent.keyboard("{Escape}");
		await expect.poll(() => screen.getByRole("textbox").elements().length).toBe(0);
		await expect.element(screen.getByRole("button", { name: "Owner Ana Souza" })).toHaveFocus();
		expect(saved).toEqual([]);
		await screen.getByRole("button", { name: "Owner Ana Souza" }).click();
		await screen.getByRole("textbox", { name: "Owner name" }).fill("Bia");
		await userEvent.keyboard("{Enter}");
		await expect.poll(() => saved).toEqual(["Bia"]);
		await expect.element(screen.getByRole("button", { name: "Owner Bia" })).toHaveFocus();
	});

	it("an empty editable row invites with Add; a read-only one shows a dash", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		await expect.element(screen.getByRole("button", { name: "Email Add" })).toBeVisible();
		const readOnly = document.querySelectorAll("dl > div")[3];
		expect(readOnly.querySelector("dd")?.textContent?.replace(/\s+/g, " ").trim()).toBe(
			"— No value"
		);
		expect(screen.getByText(/^No email|^Without/).elements()).toHaveLength(0);
	});

	it("a refused save calls onerror and clears the pending state", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const errors: unknown[] = [];
		const screen = await render(Harness, { fail: true, errors });
		await screen.getByRole("button", { name: "Email Add" }).click();
		await screen.getByRole("button", { name: "Set" }).click();
		await expect.poll(() => errors.length).toBe(1);
		await frame();
		expect(document.querySelector("[aria-busy=true]")).toBeNull();
	});

	it("the row is aria-busy while onsave runs and settled after", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const gate: { release?: () => void } = {};
		const screen = await render(Harness, { gate });
		await screen.getByRole("button", { name: "Email Add" }).click();
		await screen.getByRole("button", { name: "Set" }).click();
		await expect
			.poll(() => document.querySelector("[aria-busy=true] dt")?.textContent)
			.toBe("Email");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		gate.release?.();
		await expect.poll(() => document.querySelector("[aria-busy=true]")).toBeNull();
	});

	it("the section collapses with aria-expanded and shows its count", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { collapsible: true });
		const toggle = screen.getByRole("button", { name: /^Deal/ });
		await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
		await expect.element(screen.getByText("4", { exact: true })).toBeVisible();
		await toggle.click();
		await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
		await expect.element(screen.getByText("Stage")).not.toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("density sets the row height: 32px compact, 36px comfortable", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const compact = await render(Harness, { density: "compact" });
		const h = (el: Element) => el.getBoundingClientRect().height;
		const row = () => document.querySelector("dl > div:last-child") as HTMLElement;
		expect(h(row())).toBe(32);
		await compact.unmount();
		await render(Harness, { density: "comfortable" });
		expect(h(row())).toBe(36);
	});

	it("under a touch pointer rows are 44px and the actions are visible", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
		try {
			await render(Harness);
			expect(matchMedia("(pointer: coarse)").matches).toBe(true);
			const row = document.querySelector("dl > div:last-child") as HTMLElement;
			expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(touchTarget());
			const actions = document.querySelector(".ca-property-row__actions") as HTMLElement;
			expect(Number(getComputedStyle(actions).opacity)).toBe(1);
		} finally {
			await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: false });
		}
	});

	it("the row actions show on hover and on focus, and are hidden at rest", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const actions = document.querySelector(".ca-property-row__actions") as HTMLElement;
		const op = () => Number(getComputedStyle(actions).opacity);
		await expect.poll(op).toBe(0);
		await screen.getByRole("button", { name: "Owner Ana Souza" }).hover();
		await expect.poll(op).toBe(1);
		await screen.getByRole("button", { name: "Copy owner" }).click();
		await expect.element(screen.getByTestId("copied")).toHaveTextContent("1");
	});
});
