import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/index.js";
import Select from "../Select/Select.svelte";
import Switch from "../Switch/Switch.svelte";
import TextField from "./TextField.svelte";

/** A save the test settles by hand. */
function pending<T>() {
	let done!: (v: T) => void;
	const promise = new Promise<T>((r) => (done = r));
	return { promise, done };
}

/** Two animation frames and a microtask flush: a late promise answer has been handled by then. */
const settle = () =>
	new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

afterEach(() => setLocale("en"));

describe("TextField autosave", () => {
	it("saves once on blur and shows saving, then saved", async () => {
		const gate = pending<boolean>();
		const onsave = vi.fn((_v: string) => gate.promise);
		const screen = await render(TextField, { label: "Name", onsave });
		const input = screen.getByRole("textbox", { name: "Name" });
		await input.fill("abc");
		expect(onsave).not.toHaveBeenCalled();
		await userEvent.tab();
		expect(onsave).toHaveBeenCalledTimes(1);
		expect(onsave.mock.calls[0][0]).toBe("abc");
		await expect.element(screen.getByRole("status")).toHaveTextContent("Saving…");
		expect(screen.container.querySelector("[data-autosave]")?.getAttribute("data-autosave")).toBe(
			"saving"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		gate.done(true);
		await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await userEvent.click(input);
		await userEvent.tab();
		expect(onsave).toHaveBeenCalledTimes(1);
	});

	it("Enter saves", async () => {
		const onsave = vi.fn(async () => true);
		const screen = await render(TextField, { label: "Name", onsave });
		await screen.getByRole("textbox").fill("abc");
		await userEvent.keyboard("{Enter}");
		expect(onsave).toHaveBeenCalledTimes(1);
	});

	it("a refused save keeps the text and shows an alert with a retry", async () => {
		const onsave = vi.fn(async () => false);
		const screen = await render(TextField, { label: "Name", onsave });
		const input = screen.getByRole("textbox", { name: "Name" });
		await input.fill("abc");
		await userEvent.tab();
		await expect
			.poll(() => screen.getByRole("alert").element().textContent)
			.toContain("Could not save");
		await expect.element(input).toHaveValue("abc");
		await expect.element(input).toBeInvalid();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		onsave.mockResolvedValueOnce(true);
		await screen.getByRole("button", { name: "Try again" }).click();
		expect(onsave).toHaveBeenCalledTimes(2);
		await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
		expect(screen.getByRole("alert").elements()).toHaveLength(0);
	});

	it("a throwing save is a refusal and keeps the text", async () => {
		const onsave = vi.fn(async (_v: string): Promise<boolean> => {
			throw new Error("network");
		});
		const screen = await render(TextField, { label: "Name", onsave });
		const input = screen.getByRole("textbox");
		await input.fill("abc");
		await userEvent.tab();
		await expect.element(screen.getByRole("alert")).toBeVisible();
		await expect.element(input).toHaveValue("abc");
	});

	it("Esc on a changed field restores the saved value without saving", async () => {
		const onsave = vi.fn(async () => true);
		const screen = await render(TextField, { label: "Name", onsave, value: "Ana" });
		const input = screen.getByRole("textbox");
		await input.fill("Anabel");
		await userEvent.keyboard("{Escape}");
		await expect.element(input).toHaveValue("Ana");
		await userEvent.tab();
		expect(onsave).not.toHaveBeenCalled();
	});

	it("Esc after a refused save returns to the last saved value", async () => {
		const onsave = vi.fn(async (v: string) => v !== "bad");
		const screen = await render(TextField, { label: "Name", onsave, value: "Ana" });
		const input = screen.getByRole("textbox");
		await input.fill("bad");
		await userEvent.tab();
		await expect.element(screen.getByRole("alert")).toBeVisible();
		await input.click();
		await userEvent.keyboard("{Escape}");
		await expect.element(input).toHaveValue("Ana");
		expect(screen.getByRole("alert").elements()).toHaveLength(0);
	});

	it("Esc on an unchanged field lets the key through", async () => {
		const outer = vi.fn();
		const screen = await render(TextField, {
			label: "Name",
			onsave: async () => true,
			value: "Ana",
		});
		document.addEventListener("keydown", outer);
		await screen.getByRole("textbox").click();
		await userEvent.keyboard("{Escape}");
		document.removeEventListener("keydown", outer);
		expect(outer).toHaveBeenCalledTimes(1);
	});

	it("a newer save aborts the previous one and a late answer is ignored", async () => {
		const first = pending<boolean>();
		const second = pending<boolean>();
		const signals: AbortSignal[] = [];
		const onsave = vi.fn((_v: string, signal: AbortSignal) => {
			signals.push(signal);
			return signals.length === 1 ? first.promise : second.promise;
		});
		const screen = await render(TextField, { label: "Name", onsave });
		const input = screen.getByRole("textbox");
		await input.fill("a");
		await userEvent.tab();
		await input.fill("ab");
		await userEvent.tab();
		expect(onsave).toHaveBeenCalledTimes(2);
		expect(signals[0].aborted).toBe(true);
		expect(signals[1].aborted).toBe(false);
		second.done(true);
		await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
		first.done(false);
		await settle();
		await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
		expect(screen.getByRole("alert").elements()).toHaveLength(0);
	});

	it("autosaveDelay saves after a pause in typing", async () => {
		const onsave = vi.fn(async (_v: string) => true);
		const screen = await render(TextField, { label: "Name", onsave, autosaveDelay: 80 });
		const input = screen.getByRole("textbox").element() as HTMLInputElement;
		input.focus();
		// Three keystrokes in one task: `userEvent.type` sends each as its own CDP call, and under load the gap
		// between two passed the 80 ms delay, so a save fired mid-word (#1560).
		for (const text of ["a", "ab", "abc"]) {
			input.value = text;
			input.dispatchEvent(new InputEvent("input", { bubbles: true, data: text.at(-1) }));
		}
		expect(onsave).not.toHaveBeenCalled();
		await expect.poll(() => onsave.mock.calls.length).toBe(1);
		expect(onsave.mock.calls[0][0]).toBe("abc");
	});

	it("names follow the locale", async () => {
		setLocale("pt-BR");
		const screen = await render(TextField, { label: "Nome", onsave: async () => false });
		await screen.getByRole("textbox").fill("abc");
		await userEvent.tab();
		await expect.element(screen.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
	});
});

describe("Select and Switch autosave", () => {
	it("Select saves a choice and keeps it when the save fails", async () => {
		const onsave = vi.fn(async (_v: string) => false);
		const screen = await render(Select, {
			label: "Role",
			options: [
				{ value: "a", label: "Admin" },
				{ value: "e", label: "Editor" },
			],
			value: "a",
			onsave,
		});
		await screen.getByRole("button", { name: /Role/ }).click();
		await screen.getByRole("option", { name: "Editor" }).click();
		expect(onsave.mock.calls[0][0]).toBe("e");
		await expect.element(screen.getByRole("alert")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: /Role/ })).toHaveTextContent("Editor");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Switch saves a change and shows Saved", async () => {
		const onsave = vi.fn(async (_v: boolean) => true);
		const screen = await render(Switch, { label: "Notify", onsave });
		await screen.getByRole("switch", { name: "Notify" }).click();
		expect(onsave.mock.calls[0][0]).toBe(true);
		await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Switch keeps its position and offers a retry when refused", async () => {
		const onsave = vi.fn(async (_v: boolean) => false);
		const screen = await render(Switch, { label: "Notify", onsave });
		const sw = screen.getByRole("switch", { name: "Notify" });
		await sw.click();
		await expect.element(screen.getByRole("alert")).toBeVisible();
		await expect.element(sw).toBeChecked();
		await screen.getByRole("button", { name: "Try again" }).click();
		expect(onsave).toHaveBeenCalledTimes(2);
	});
});
