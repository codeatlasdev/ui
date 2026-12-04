import { describe, expect, it } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { settled } from "../../../../tests/settled";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import InfoTip from "./InfoTip.svelte";

const tipText = "Share of contacts with a purchase in the period";

/** A real tap: CDP touch events produce pointerType "touch" and the click that follows. */
async function tap(el: Element) {
	const r = el.getBoundingClientRect();
	const touchPoints = [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }];
	await cdp().send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints });
	await cdp().send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

describe("InfoTip", () => {
	it("is a named button; keyboard focus opens the tip, Escape closes it", async () => {
		const screen = await render(InfoTip, { content: tipText });
		const trigger = screen.getByRole("button", { name: "More information" });
		await expect.element(page.getByRole("tooltip")).not.toBeInTheDocument();
		await userEvent.tab();
		await expect.element(trigger).toHaveFocus();
		const tip = page.getByRole("tooltip");
		await expect.element(tip).toHaveTextContent(tipText);
		await expect.element(trigger).toHaveAttribute("aria-describedby");
		await settled();
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await userEvent.keyboard("{Escape}");
		await expect.element(tip).not.toBeInTheDocument();
	});

	it("blur closes it", async () => {
		await render(InfoTip, { content: tipText });
		await userEvent.tab();
		await expect.element(page.getByRole("tooltip")).toBeVisible();
		await userEvent.tab();
		await expect.element(page.getByRole("tooltip")).not.toBeInTheDocument();
	});

	it("opens on hover", async () => {
		const screen = await render(InfoTip, { content: tipText });
		await screen.getByRole("button", { name: "More information" }).hover();
		await expect.element(page.getByRole("tooltip")).toBeVisible();
	});

	it("a tap opens it, a second tap closes it, a tap elsewhere closes it", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
		try {
			const screen = await render(InfoTip, { content: tipText });
			const trigger = screen.getByRole("button", { name: "More information" }).element();
			await tap(trigger);
			await expect.element(page.getByRole("tooltip")).toBeVisible();
			await tap(trigger);
			await expect.element(page.getByRole("tooltip")).not.toBeInTheDocument();
			await tap(trigger);
			await expect.element(page.getByRole("tooltip")).toBeVisible();
			await tap(document.body);
			await expect.element(page.getByRole("tooltip")).not.toBeInTheDocument();
		} finally {
			await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: false });
		}
	});

	it("has a 44px hit area under a coarse pointer", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
		try {
			const screen = await render(InfoTip, { content: tipText });
			expect(matchMedia("(pointer: coarse)").matches).toBe(true);
			const el = q(screen.container, ".ca-info-tip");
			const a = getComputedStyle(el, "::after");
			expect(a.content).not.toBe("none");
			expect(Number.parseFloat(a.width)).toBeGreaterThanOrEqual(touchTarget());
			expect(Number.parseFloat(a.height)).toBeGreaterThanOrEqual(touchTarget());
		} finally {
			await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: false });
		}
	});
});
