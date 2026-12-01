import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import PinPad from "./PinPad.svelte";

// #1152: a PIN entry that works with no physical keyboard, wired to PinInput.
const digit = (screen: Awaited<ReturnType<typeof render>>, d: string) =>
	screen.getByRole("button", { name: d, exact: true });

describe("PinPad (#1152)", () => {
	it("enters a PIN with the pad alone and completes once", async () => {
		const oncomplete = vi.fn();
		const screen = await render(PinPad, { label: "PIN", length: 4, oncomplete });
		for (const d of "123") await digit(screen, d).click();
		expect(oncomplete).not.toHaveBeenCalled();
		await digit(screen, "4").click();
		expect(oncomplete).toHaveBeenCalledExactlyOnceWith("1234");
		await digit(screen, "5").click();
		expect(oncomplete).toHaveBeenCalledOnce();
		await expect.element(screen.getByLabelText("PIN")).toHaveValue("1234");
	});

	it("a PIN that is already full on mount is not a completion, a new one is", async () => {
		const oncomplete = vi.fn();
		const screen = await render(PinPad, { label: "PIN", length: 4, value: "1234", oncomplete });
		expect(oncomplete).not.toHaveBeenCalled();
		await screen.getByRole("button", { name: "Clear all" }).click();
		for (const d of "5678") await digit(screen, d).click();
		expect(oncomplete).toHaveBeenCalledExactlyOnceWith("5678");
	});

	it("masks by default and shows digits with mask off", async () => {
		const masked = await render(PinPad, { label: "PIN", length: 4 });
		await digit(masked, "7").click();
		expect(masked.container.querySelector(".ca-pin__cell")?.textContent?.trim()).toBe("•");
		masked.unmount();
		const plain = await render(PinPad, { label: "PIN", length: 4, mask: false });
		await digit(plain, "7").click();
		expect(plain.container.querySelector(".ca-pin__cell")?.textContent?.trim()).toBe("7");
	});

	it("Delete and Clear all edit the PIN", async () => {
		const screen = await render(PinPad, { label: "PIN", length: 4 });
		for (const d of "123") await digit(screen, d).click();
		await screen.getByRole("button", { name: "Delete" }).click();
		await expect.element(screen.getByLabelText("PIN")).toHaveValue("12");
		await screen.getByRole("button", { name: "Clear all" }).click();
		await expect.element(screen.getByLabelText("PIN")).toHaveValue("");
	});

	it("never asks a touch screen for the system keyboard, and a physical one still types", async () => {
		const oncomplete = vi.fn();
		const screen = await render(PinPad, { label: "PIN", length: 4, oncomplete });
		const input = screen.getByLabelText("PIN").element() as HTMLInputElement;
		expect(input.inputMode).toBe("none");
		expect(document.activeElement).toBe(input);
		await userEvent.keyboard("9876");
		expect(oncomplete).toHaveBeenCalledExactlyOnceWith("9876");
	});

	it("the pad is a named group of 12 keys of at least 72 px and axe passes", async () => {
		const screen = await render(PinPad, { label: "PIN", length: 4, error: "Wrong PIN" });
		await expect.element(screen.getByRole("group", { name: "PIN pad" })).toBeInTheDocument();
		const keys = [...screen.container.querySelectorAll<HTMLElement>(".ca-vkb__key")];
		expect(keys).toHaveLength(12);
		for (const k of keys) expect(k.getBoundingClientRect().height).toBeGreaterThanOrEqual(72);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a disabled pad does nothing", async () => {
		const screen = await render(PinPad, { label: "PIN", length: 4, disabled: true });
		await expect.element(digit(screen, "1")).toBeDisabled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
