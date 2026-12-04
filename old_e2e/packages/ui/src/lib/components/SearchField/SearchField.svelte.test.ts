import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { setLocale } from "../../i18n/index.js";
import SearchField from "./SearchField.svelte";

/** Two animation frames: `announce` writes its text on the next one, so a message that was going to come has come. */
const frames = () =>
	new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

const status = () => document.querySelector("[data-ca-announcer=polite]");

afterEach(() => {
	vi.useRealTimers();
	setLocale("en");
});

describe("SearchField", () => {
	it("is a search landmark with a named box", async () => {
		const screen = await render(SearchField, { label: "Find numbers" });
		await expect.element(screen.getByRole("search")).toBeVisible();
		await expect.element(screen.getByRole("searchbox", { name: "Find numbers" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("calls onsearch once, debounce ms after the last keystroke", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const onsearch = vi.fn();
		const screen = await render(SearchField, { onsearch, debounce: 120 });
		const box = screen.getByRole("searchbox").element() as HTMLInputElement;
		const type = (text: string) => {
			box.value = text;
			box.dispatchEvent(new Event("input", { bubbles: true }));
		};
		type("an");
		await vi.advanceTimersByTimeAsync(80);
		type("ana");
		await vi.advanceTimersByTimeAsync(119);
		expect(onsearch).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		expect(onsearch).toHaveBeenCalledExactlyOnceWith("ana");
		await vi.advanceTimersByTimeAsync(1000);
		expect(onsearch).toHaveBeenCalledTimes(1);
	});

	it("Enter searches at once", async () => {
		const onsearch = vi.fn();
		const screen = await render(SearchField, { onsearch, debounce: 5000 });
		await screen.getByRole("searchbox").fill("ana");
		await userEvent.keyboard("{Enter}");
		expect(onsearch).toHaveBeenCalledExactlyOnceWith("ana");
	});

	it("Esc with text clears it and searches the empty query", async () => {
		const onsearch = vi.fn();
		const screen = await render(SearchField, { onsearch, debounce: 5000, value: "ana" });
		const box = screen.getByRole("searchbox");
		await box.click();
		await userEvent.keyboard("{Escape}");
		await expect.element(box).toHaveValue("");
		await expect.element(box).toHaveFocus();
		expect(onsearch).toHaveBeenCalledExactlyOnceWith("");
	});

	it("Esc on an empty field does not stop the key", async () => {
		const outer = vi.fn();
		const screen = await render(SearchField, {});
		document.addEventListener("keydown", outer);
		await screen.getByRole("searchbox").click();
		await userEvent.keyboard("{Escape}");
		document.removeEventListener("keydown", outer);
		expect(outer).toHaveBeenCalledTimes(1);
	});

	it("Esc with text does not reach an outer listener", async () => {
		const outer = vi.fn();
		const screen = await render(SearchField, { value: "x" });
		document.addEventListener("keydown", outer);
		await screen.getByRole("searchbox").click();
		await userEvent.keyboard("{Escape}");
		document.removeEventListener("keydown", outer);
		expect(outer).not.toHaveBeenCalled();
	});

	it("the clear button is named, shown only with text, and refocuses the box", async () => {
		const onsearch = vi.fn();
		const screen = await render(SearchField, { onsearch, debounce: 0 });
		expect(screen.getByRole("button", { name: "Clear search" }).elements()).toHaveLength(0);
		const box = screen.getByRole("searchbox");
		await box.fill("ana");
		const clear = screen.getByRole("button", { name: "Clear search" });
		await expect.element(clear).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await clear.click();
		await expect.element(box).toHaveValue("");
		await expect.element(box).toHaveFocus();
		expect(onsearch).toHaveBeenLastCalledWith("");
		expect(screen.getByRole("button", { name: "Clear search" }).elements()).toHaveLength(0);
	});

	it("the clear name follows the locale", async () => {
		setLocale("pt-BR");
		const screen = await render(SearchField, { value: "ana", label: "Buscar números" });
		await expect.element(screen.getByRole("button", { name: "Limpar busca" })).toBeVisible();
	});

	it("announces the count once, and 'No results' for zero", async () => {
		const screen = await render(SearchField, { value: "ana", count: 3 });
		await expect.poll(() => status()?.textContent).toBe("3 results");
		await screen.rerender({ count: 0 });
		await expect.poll(() => status()?.textContent).toBe("No results");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("says nothing about results while the box is empty", async () => {
		const region = status();
		if (region) region.textContent = "";
		await render(SearchField, { count: 0 });
		await frames();
		expect(status()?.textContent ?? "").toBe("");
	});
});
