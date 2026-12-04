import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import Harness from "./VirtualKeyboardHarness.test.svelte";

// #1152: the on-screen keyboard (pt-BR and numeric): ç and accents, 56 px keys, no physical keyboard.
const key = (screen: Awaited<ReturnType<typeof render>>, name: string) =>
	screen.getByRole("button", { name, exact: true });
const value = (screen: Awaited<ReturnType<typeof render>>) =>
	screen.getByTestId("value").element().textContent;

async function tap(screen: Awaited<ReturnType<typeof render>>, ...names: string[]) {
	for (const n of names) await key(screen, n).click();
}

describe("VirtualKeyboard (#1152)", () => {
	it("types with the mouse: letters, ç, digits and the keys beside them", async () => {
		const screen = await render(Harness);
		await tap(screen, "a", "ç", "o", "1", "-", "@");
		expect(value(screen)).toBe("aço1-@");
		expect((screen.container.querySelector("#field") as HTMLInputElement).value).toBe("aço1-@");
	});

	it("accent keys compose: ~ then a gives ã, ´ then e gives é", async () => {
		const screen = await render(Harness);
		await tap(screen, "Tilde", "a", "Acute accent", "e", "Circumflex accent", "o");
		expect(value(screen)).toBe("ãéô");
	});

	it("an armed accent and Shift show as pressed, and release after a letter", async () => {
		const screen = await render(Harness);
		await tap(screen, "Shift");
		await expect.element(key(screen, "Shift")).toHaveAttribute("aria-pressed", "true");
		await tap(screen, "Grave accent");
		await expect.element(key(screen, "Grave accent")).toHaveAttribute("aria-pressed", "true");
		await tap(screen, "A");
		expect(value(screen)).toBe("À");
		await expect.element(key(screen, "Shift")).toHaveAttribute("aria-pressed", "false");
		await expect.element(key(screen, "Grave accent")).toHaveAttribute("aria-pressed", "false");
	});

	it("shows capitals while Shift is on", async () => {
		const screen = await render(Harness);
		await tap(screen, "Shift");
		await expect.element(key(screen, "Ç")).toBeInTheDocument();
		await expect.element(key(screen, "Q")).toBeInTheDocument();
	});

	it("Backspace, Space and maxlength", async () => {
		const screen = await render(Harness, { maxlength: 4 });
		await tap(screen, "a", "b", "Space", "c", "d");
		expect(value(screen)).toBe("ab c");
		await tap(screen, "Delete");
		expect(value(screen)).toBe("ab ");
	});

	it("Enter calls onenter with the value", async () => {
		const onenter = vi.fn();
		const screen = await render(Harness, { initial: "ok", onenter });
		await tap(screen, "Enter");
		expect(onenter).toHaveBeenCalledExactlyOnceWith("ok");
	});

	it("every key is at least 56 px, 72 px at lg and 96 px at xl", async () => {
		for (const [size, min] of [
			[undefined, 56],
			["lg", 72],
			["xl", 96],
		] as const) {
			const screen = await render(Harness, { size });
			const keys = [...screen.container.querySelectorAll<HTMLElement>(".ca-vkb__key")];
			expect(keys.length).toBeGreaterThan(40);
			for (const k of keys) {
				const r = k.getBoundingClientRect();
				expect(r.height, `${k.textContent} height`).toBeGreaterThanOrEqual(min);
				expect(r.width, `${k.textContent} width`).toBeGreaterThanOrEqual(min - 1);
			}
			screen.unmount();
		}
	});

	it("numeric: a 3x4 pad with 0-9, clear and delete, keys of 56 px", async () => {
		const screen = await render(Harness, { layout: "numeric", maxlength: 6 });
		await tap(screen, "1", "2", "3", "0", "9");
		expect(value(screen)).toBe("12309");
		await tap(screen, "Delete");
		expect(value(screen)).toBe("1230");
		await tap(screen, "Clear all");
		expect(value(screen)).toBe("");
		const keys = [...screen.container.querySelectorAll<HTMLElement>(".ca-vkb__key")];
		expect(keys).toHaveLength(12);
		for (const k of keys) expect(k.getBoundingClientRect().height).toBeGreaterThanOrEqual(56);
	});

	it("pressing a key does not take focus from the field", async () => {
		const screen = await render(Harness);
		const field = screen.container.querySelector("#field") as HTMLInputElement;
		field.focus();
		await tap(screen, "x");
		expect(document.activeElement).toBe(field);
	});

	it("keys are buttons a keyboard or a remote can reach and press", async () => {
		const screen = await render(Harness);
		const q = key(screen, "q").element() as HTMLElement;
		q.focus();
		await userEvent.keyboard("{Enter}");
		expect(value(screen)).toBe("q");
		await userEvent.keyboard(" ");
		expect(value(screen)).toBe("qq");
	});

	it("the group is named and axe passes, plain, with Shift and an accent armed, and numeric", async () => {
		const screen = await render(Harness);
		await expect.element(screen.getByRole("group", { name: "Keyboard" })).toBeInTheDocument();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await tap(screen, "Shift", "Tilde");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		screen.unmount();
		const pad = await render(Harness, { layout: "numeric" });
		await expect.element(pad.getByRole("group", { name: "Number pad" })).toBeInTheDocument();
		expect(await checkA11y(pad.container)).toHaveNoViolations();
	});
});
