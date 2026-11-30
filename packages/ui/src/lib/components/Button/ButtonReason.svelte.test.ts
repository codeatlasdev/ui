import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./ButtonReason.test.svelte";

// #835 item 3: a disabled button that says why. Native `disabled` drops the button from the tab order
// and ignores a tap, so nobody (keyboard, screen reader, touch) can learn the reason. With
// `disabledReason` it stays reachable (`aria-disabled`), carries the reason as its description,
// refuses the action (click, Enter in a field, submit) and speaks the reason on every attempt.
// Playwright's actionability check treats aria-disabled as disabled and would wait forever; a person
// can still tap it, so the actions on it are forced.
const announced = () =>
	document.querySelector('[data-ca-announcer="assertive"]')?.textContent ?? "";

describe("Button disabledReason (#835)", () => {
	it("stays in the tab order and carries the reason as its description", async () => {
		await render(Harness, { reason: "Fill in the name first" });
		const btn = page.getByRole("button", { name: "Save" });
		await expect.element(btn).toHaveAttribute("aria-disabled", "true");
		expect((btn.element() as HTMLButtonElement).disabled).toBe(false);
		await expect.element(btn).toHaveAccessibleDescription("Fill in the name first");
		(page.getByRole("textbox", { name: "Name" }).element() as HTMLElement).focus();
		await userEvent.tab();
		await expect.element(btn).toHaveFocus();
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});

	it("refuses the action and speaks the reason: click, Enter on it, Enter in a field", async () => {
		const onclick = vi.fn();
		const onsubmit = vi.fn();
		await render(Harness, { reason: "Fill in the name first", onclick, onsubmit });
		const btn = page.getByRole("button", { name: "Save" });
		await btn.click({ force: true });
		await expect.poll(announced).toBe("Fill in the name first");
		(btn.element() as HTMLElement).focus();
		await userEvent.keyboard("{Enter}");
		(page.getByRole("textbox", { name: "Name" }).element() as HTMLElement).focus();
		await userEvent.keyboard("{Enter}");
		expect(onclick).not.toHaveBeenCalled();
		expect(onsubmit).not.toHaveBeenCalled();
	});

	it("does not take the hover fill of an enabled button", async () => {
		await render(Harness, { reason: "Fill in the name first" });
		const btn = page.getByRole("button", { name: "Save" }).element() as HTMLElement;
		const rest = getComputedStyle(btn).backgroundColor;
		await userEvent.hover(btn, { force: true });
		expect(getComputedStyle(btn).backgroundColor).toBe(rest);
	});

	it("a link with a reason stays focusable and does not navigate", async () => {
		const onclick = vi.fn();
		await render(Harness, { reason: "Pick a plan first", href: "#next", onclick });
		const link = page.getByRole("link", { name: "Open" });
		await expect.element(link).toHaveAccessibleDescription("Pick a plan first");
		expect(link.element().getAttribute("tabindex")).toBeNull();
		await link.click({ force: true });
		expect(location.hash).not.toBe("#next");
		expect(onclick).not.toHaveBeenCalled();
	});

	it("without a reason, or once enabled, it is the plain button", async () => {
		const onsubmit = vi.fn();
		const s = await render(Harness, { onsubmit });
		expect(
			(page.getByRole("button", { name: "Save" }).element() as HTMLButtonElement).disabled
		).toBe(true);
		await s.rerender({ reason: "Fill in the name first", disabled: false, onsubmit });
		const btn = page.getByRole("button", { name: "Save" });
		await expect.element(btn).not.toHaveAttribute("aria-describedby");
		await btn.click();
		expect(onsubmit).toHaveBeenCalledOnce();
	});
});
