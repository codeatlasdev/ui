import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./SpreadsheetGrid.test.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const cell = (c: Element, r: number, col: number) =>
	c.querySelector<HTMLElement>(`[data-cell="${r}:${col}"]`) as HTMLElement;
const active = () => document.activeElement as HTMLElement;
const at = () => active()?.getAttribute("data-cell");
const text = (c: Element, r: number, col: number) => cell(c, r, col).textContent?.trim();
const press = async (el: Element, k: string, init: KeyboardEventInit = {}) => {
	el.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })
	);
	await frame();
};
const input = (c: Element) => c.querySelector<HTMLInputElement>("input.ca-spreadsheet__input");
const type = async (el: HTMLInputElement, value: string) => {
	el.value = value;
	el.dispatchEvent(new Event("input", { bubbles: true }));
	await frame();
};
const paste = async (el: Element, data: string) => {
	const dt = new DataTransfer();
	dt.setData("text/plain", data);
	el.dispatchEvent(
		new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })
	);
	await frame();
};
const setup = async (props: Record<string, unknown> = {}) => {
	await page.viewport(...VIEWPORTS.desktop);
	const screen = await render(Harness, { props });
	cell(screen.container, 0, 0).focus();
	await frame();
	return screen;
};

describe("SpreadsheetGrid keyboard", () => {
	it("is a named grid with one tab stop and header and row labels", async () => {
		const screen = await setup();
		const grid = screen.container.querySelector("[role=grid]") as HTMLElement;
		expect(grid.getAttribute("aria-label")).toBe("Price table");
		expect(grid.getAttribute("aria-rowcount")).toBe("4");
		expect(grid.getAttribute("aria-colcount")).toBe("5");
		expect(screen.container.querySelectorAll('[data-cell][tabindex="0"]').length).toBe(1);
		expect(
			Array.from(screen.container.querySelectorAll("thead th")).map((t) => t.textContent?.trim())
		).toEqual(["Row", "Product", "Price", "Stock", "SKU"]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("moves the active cell with the arrows, Home, End and Ctrl", async () => {
		const screen = await setup();
		await press(active(), "ArrowDown");
		expect(at()).toBe("1:0");
		await press(active(), "ArrowRight");
		expect(at()).toBe("1:1");
		await press(active(), "ArrowUp");
		await press(active(), "ArrowUp");
		expect(at()).toBe("0:1");
		await press(active(), "End");
		expect(at()).toBe("0:3");
		await press(active(), "Home");
		expect(at()).toBe("0:0");
		await press(active(), "ArrowDown", { ctrlKey: true });
		expect(at()).toBe("2:0");
		await press(active(), "ArrowLeft");
		expect(at()).toBe("2:0");
		expect(cell(screen.container, 2, 0).getAttribute("tabindex")).toBe("0");
		expect(cell(screen.container, 0, 0).getAttribute("tabindex")).toBe("-1");
	});

	it("Tab goes to the next cell, and leaves the grid after the last one", async () => {
		const screen = await setup();
		const tab = await (async () => {
			const e = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
			active().dispatchEvent(e);
			await frame();
			return e;
		})();
		expect(tab.defaultPrevented).toBe(true);
		expect(at()).toBe("0:1");
		await press(active(), "Tab", { shiftKey: true });
		expect(at()).toBe("0:0");
		cell(screen.container, 2, 3).focus();
		await press(active(), "ArrowRight");
		const last = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
		active().dispatchEvent(last);
		expect(last.defaultPrevented).toBe(false);
		const first = new KeyboardEvent("keydown", {
			key: "Tab",
			shiftKey: true,
			bubbles: true,
			cancelable: true,
		});
		cell(screen.container, 0, 0).focus();
		active().dispatchEvent(first);
		expect(first.defaultPrevented).toBe(false);
	});

	it("Enter edits, typing replaces, Enter saves and moves down", async () => {
		const onchange = vi.fn();
		const screen = await setup({ onchange });
		await press(active(), "Enter");
		const el = input(screen.container) as HTMLInputElement;
		await expect.poll(() => document.activeElement).toBe(el);
		expect(el.value).toBe("Ribbon");
		expect(el.getAttribute("aria-label")).toBe("Product, row 1");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await type(el, "Tape");
		await press(el, "Enter");
		expect(input(screen.container)).toBeNull();
		expect(onchange).toHaveBeenCalledWith([
			{ row: 0, column: "name", value: "Tape", previous: "Ribbon" },
		]);
		expect(text(screen.container, 0, 0)).toBe("Tape");
		expect(at()).toBe("1:0");
		await press(active(), "x");
		const typed = input(screen.container) as HTMLInputElement;
		expect(typed.value).toBe("x");
		await press(typed, "Escape");
		expect(input(screen.container)).toBeNull();
		expect(text(screen.container, 1, 0)).toBe("Paper");
		expect(at()).toBe("1:0");
	});

	it("Escape cancels, Tab saves and moves right, number cells refuse text", async () => {
		const onchange = vi.fn();
		const screen = await setup({ onchange });
		await press(active(), "F2");
		await type(input(screen.container) as HTMLInputElement, "Nope");
		await press(input(screen.container) as HTMLInputElement, "Escape");
		expect(onchange).not.toHaveBeenCalled();
		expect(text(screen.container, 0, 0)).toBe("Ribbon");
		await press(active(), "ArrowRight");
		await press(active(), "Enter");
		let el = input(screen.container) as HTMLInputElement;
		await type(el, "abc");
		await press(el, "Enter");
		expect(input(screen.container)).not.toBeNull();
		expect(el.getAttribute("aria-invalid")).toBe("true");
		expect(screen.container.querySelector("[role=alert]")?.textContent).toContain("Enter a number");
		await type(el, "12,5");
		await press(el, "Tab");
		expect(input(screen.container)).toBeNull();
		expect(onchange).toHaveBeenCalledWith([{ row: 0, column: "price", value: 12.5, previous: 10 }]);
		expect(at()).toBe("0:2");
		await press(active(), "Enter");
		el = input(screen.container) as HTMLInputElement;
		await press(el, "Tab", { shiftKey: true });
		expect(at()).toBe("0:1");
	});

	it("does not edit a read-only column or anything when readonly", async () => {
		const screen = await setup();
		cell(screen.container, 0, 3).focus();
		await press(active(), "ArrowRight");
		await press(active(), "Enter");
		expect(input(screen.container)).toBeNull();
		expect(cell(screen.container, 0, 3).getAttribute("aria-readonly")).toBe("true");
		const ro = await render(Harness, { props: { readonly: true } });
		cell(ro.container, 0, 0).focus();
		await press(active(), "Enter");
		await press(active(), "x");
		expect(input(ro.container)).toBeNull();
		await press(active(), "ArrowDown");
		expect(at()).toBe("1:0");
	});

	it("Delete clears the selected cells but not read-only ones", async () => {
		const onchange = vi.fn();
		const screen = await setup({ onchange });
		await press(active(), "ArrowRight");
		await press(active(), "ArrowRight", { shiftKey: true });
		await press(active(), "ArrowDown", { shiftKey: true });
		expect(cell(screen.container, 1, 2).getAttribute("aria-selected")).toBe("true");
		expect(cell(screen.container, 0, 0).getAttribute("aria-selected")).toBe("false");
		await press(active(), "ArrowRight", { shiftKey: true });
		await press(active(), "Delete");
		expect(onchange.mock.calls[0][0].length).toBe(4);
		expect(text(screen.container, 0, 1)).toBe("");
		expect(text(screen.container, 1, 2)).toBe("");
		expect(text(screen.container, 1, 3)).toBe("P-1");
	});
});

describe("SpreadsheetGrid clipboard", () => {
	it("pastes a TSV block from the active cell, converting numbers", async () => {
		const onchange = vi.fn();
		const screen = await setup({ onchange });
		await press(active(), "ArrowDown");
		await paste(active(), "Cable\t15\t6\nHose\t25,5\t7");
		expect(onchange).toHaveBeenCalledTimes(1);
		expect(onchange.mock.calls[0][0]).toEqual([
			{ row: 1, column: "name", value: "Cable", previous: "Paper" },
			{ row: 1, column: "price", value: 15, previous: 20 },
			{ row: 1, column: "stock", value: 6, previous: 8 },
			{ row: 2, column: "name", value: "Hose", previous: "Ink" },
			{ row: 2, column: "price", value: 25.5, previous: 30 },
			{ row: 2, column: "stock", value: 7, previous: 2 },
		]);
		expect(text(screen.container, 2, 1)).toBe("25.5");
	});

	it("clips a block that runs past the grid and skips read-only and bad cells", async () => {
		const onchange = vi.fn();
		const screen = await setup({ onchange });
		cell(screen.container, 2, 0).focus();
		await paste(active(), "A\tx\t3\tZ\nlost\tlost\tlost\tlost");
		expect(onchange.mock.calls[0][0]).toEqual([
			{ row: 2, column: "name", value: "A", previous: "Ink" },
			{ row: 2, column: "stock", value: 3, previous: 2 },
		]);
		expect(text(screen.container, 2, 3)).toBe("I-1");
		const live = Array.from(document.querySelectorAll("[data-ca-announcer]"))
			.map((e) => e.textContent)
			.join("|");
		expect(live).toContain("2 cells pasted, 2 skipped");
	});

	it("fills a selection with one pasted value", async () => {
		const onchange = vi.fn();
		const screen = await setup({ onchange });
		await press(active(), "ArrowRight");
		await press(active(), "ArrowDown", { shiftKey: true });
		await press(active(), "ArrowDown", { shiftKey: true });
		await paste(active(), "99");
		expect(onchange.mock.calls[0][0].map((c: { value: number }) => c.value)).toEqual([99, 99, 99]);
		expect([0, 1, 2].map((r) => text(screen.container, r, 1))).toEqual(["99", "99", "99"]);
	});

	it("copies the selection as TSV", async () => {
		const screen = await setup();
		await press(active(), "ArrowDown", { shiftKey: true });
		await press(active(), "ArrowRight", { shiftKey: true });
		const dt = new DataTransfer();
		const e = new ClipboardEvent("copy", { clipboardData: dt, bubbles: true, cancelable: true });
		active().dispatchEvent(e);
		expect(e.defaultPrevented).toBe(true);
		expect(dt.getData("text/plain")).toBe("Ribbon\t10\nPaper\t20");
		expect(screen.container).toBeTruthy();
	});
});

describe("SpreadsheetGrid pointer", () => {
	it("a click selects, Shift+click extends, a double click edits", async () => {
		const screen = await setup();
		const c = (r: number, col: number) => cell(screen.container, r, col);
		c(1, 1).dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
		c(1, 1).focus();
		await frame();
		expect(c(1, 1).getAttribute("tabindex")).toBe("0");
		c(2, 2).dispatchEvent(
			new MouseEvent("mousedown", { bubbles: true, cancelable: true, shiftKey: true })
		);
		await frame();
		expect(c(2, 2).getAttribute("aria-selected")).toBe("true");
		expect(c(1, 1).getAttribute("aria-selected")).toBe("true");
		expect(c(0, 0).getAttribute("aria-selected")).toBe("false");
		c(2, 2).dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
		await expect.poll(() => input(screen.container)).not.toBeNull();
	});
});
