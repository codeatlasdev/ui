import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import Harness from "./CallControlsHarness.test.svelte";

// #668: the control bar of a call.
describe("CallControls (#668)", () => {
	it("is a named group of buttons and passes axe", async () => {
		const screen = await render(Harness, {});
		await expect.element(screen.getByRole("group", { name: "Call controls" })).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "Microphone" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a toggle reports and flips its pressed state", async () => {
		const ontoggle = vi.fn();
		const screen = await render(Harness, { ontoggle });
		const mic = screen.getByRole("button", { name: "Microphone" });
		await expect.element(mic).toHaveAttribute("aria-pressed", "true");
		await mic.click();
		expect(ontoggle).toHaveBeenCalledWith(false);
		await expect.element(mic).toHaveAttribute("aria-pressed", "false");
		await expect
			.element(screen.getByRole("button", { name: "Camera" }))
			.toHaveAttribute("aria-pressed", "false");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the danger button is not a toggle and calls its handler", async () => {
		const onhangup = vi.fn();
		const screen = await render(Harness, { onhangup });
		const leave = screen.getByRole("button", { name: "Leave" });
		await expect.element(leave).not.toHaveAttribute("aria-pressed");
		await leave.click();
		expect(onhangup).toHaveBeenCalledTimes(1);
		const el = leave.element() as HTMLElement;
		expect(el.hasAttribute("data-danger")).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("every button reaches --ca-touch-target, and compact the control height", async () => {
		const token = (name: string) => {
			const probe = document.createElement("div");
			probe.style.width = `var(${name})`;
			document.body.append(probe);
			const w = probe.getBoundingClientRect().width;
			probe.remove();
			return w;
		};
		const touch = token("--ca-touch-target");
		const control = token("--ca-control-height");
		const screen = await render(Harness, {});
		for (const b of screen.container.querySelectorAll("button")) {
			const r = b.getBoundingClientRect();
			expect(r.width).toBeGreaterThanOrEqual(touch);
			expect(r.height).toBeGreaterThanOrEqual(touch);
		}
		const compact = await render(Harness, { compact: true });
		for (const b of compact.container.querySelectorAll("button")) {
			const r = b.getBoundingClientRect();
			expect(r.width).toBeGreaterThanOrEqual(control);
			expect(r.height).toBeGreaterThanOrEqual(control);
			expect(r.height).toBeLessThanOrEqual(touch);
		}
	});

	it("is reachable and operable by keyboard", async () => {
		const ontoggle = vi.fn();
		const screen = await render(Harness, { ontoggle });
		const mic = screen.getByRole("button", { name: "Microphone" }).element() as HTMLElement;
		mic.focus();
		const { userEvent } = await import("vitest/browser");
		await userEvent.keyboard("{Enter}");
		expect(ontoggle).toHaveBeenCalledWith(false);
	});
});
