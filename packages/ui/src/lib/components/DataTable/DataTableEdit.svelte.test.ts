import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./DataTableEdit.test.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const trigger = (c: Element, name: string) =>
	Array.from(c.querySelectorAll<HTMLElement>("button.ca-datatable__edit")).find(
		(b) => b.getAttribute("aria-label") === name
	) as HTMLElement;
const input = (c: Element) => c.querySelector<HTMLInputElement>("input.ca-datatable__edit-input");
const open = async (c: Element, name: string) => {
	trigger(c, name).click();
	await expect.poll(() => input(c)).not.toBeNull();
	return input(c) as HTMLInputElement;
};
const type = async (el: HTMLInputElement, value: string) => {
	el.value = value;
	el.dispatchEvent(new Event("input", { bubbles: true }));
	await frame();
};
const key = async (el: Element, k: string) => {
	el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
	await frame();
};

describe("DataTable inline edit", () => {
	it("gives only the editable columns an edit button, named by column and value", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { onCellEdit: () => {} } });
		expect(trigger(screen.container, "Edit Title: Task 1")).toBeTruthy();
		expect(trigger(screen.container, "Edit Qty: 3")).toBeTruthy();
		expect(screen.container.querySelectorAll("button.ca-datatable__edit").length).toBe(4);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("adds nothing without onCellEdit", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {});
		expect(screen.container.querySelector("button.ca-datatable__edit")).toBeNull();
	});

	it("Enter saves the typed text and puts focus back on the cell", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onCellEdit = vi.fn();
		const screen = await render(Harness, { props: { onCellEdit } });
		const el = await open(screen.container, "Edit Title: Task 1");
		expect(el.value).toBe("Task 1");
		expect(document.activeElement).toBe(el);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await type(el, "Renamed");
		await key(el, "Enter");
		await expect.poll(() => input(screen.container)).toBeNull();
		expect(onCellEdit).toHaveBeenCalledTimes(1);
		expect(onCellEdit).toHaveBeenCalledWith({
			row: { id: "a", title: "Task 1", qty: 3, status: "Open" },
			rowId: "a",
			column: "title",
			value: "Renamed",
			previous: "Task 1",
		});
		expect(document.activeElement).toBe(trigger(screen.container, "Edit Title: Task 1"));
	});

	it("Escape drops the change", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onCellEdit = vi.fn();
		const screen = await render(Harness, { props: { onCellEdit } });
		const el = await open(screen.container, "Edit Title: Task 1");
		await type(el, "Nope");
		await key(el, "Escape");
		await expect.poll(() => input(screen.container)).toBeNull();
		expect(onCellEdit).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(trigger(screen.container, "Edit Title: Task 1"));
	});

	it("leaving the field saves it, and an unchanged value reports nothing", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onCellEdit = vi.fn();
		const screen = await render(Harness, { props: { onCellEdit } });
		let el = await open(screen.container, "Edit Title: Task 1");
		await key(el, "Enter");
		await expect.poll(() => input(screen.container)).toBeNull();
		expect(onCellEdit).not.toHaveBeenCalled();
		el = await open(screen.container, "Edit Title: Task 2");
		await type(el, "Blurred");
		el.blur();
		await expect.poll(() => onCellEdit.mock.calls.length).toBe(1);
		expect(onCellEdit.mock.calls[0][0].value).toBe("Blurred");
	});

	it("a number cell reports a number and keeps a bad entry open with the reason", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onCellEdit = vi.fn();
		const screen = await render(Harness, { props: { onCellEdit } });
		const el = await open(screen.container, "Edit Qty: 3");
		expect(el.type).toBe("text");
		expect(el.inputMode).toBe("decimal");
		await type(el, "abc");
		await key(el, "Enter");
		expect(input(screen.container)).not.toBeNull();
		expect(el.getAttribute("aria-invalid")).toBe("true");
		expect(screen.container.querySelector("[role=alert]")?.textContent).toContain("Enter a number");
		expect(onCellEdit).not.toHaveBeenCalled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await type(el, "7,5");
		await key(el, "Enter");
		await expect.poll(() => input(screen.container)).toBeNull();
		expect(onCellEdit.mock.calls[0][0]).toMatchObject({ column: "qty", value: 7.5, previous: 3 });
	});

	it("an error string from onCellEdit keeps the field open, a clean return closes it", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		let fail = true;
		const onCellEdit = vi.fn(async () => (fail ? "Title taken" : undefined));
		const screen = await render(Harness, { props: { onCellEdit } });
		const el = await open(screen.container, "Edit Title: Task 1");
		await type(el, "Dup");
		await key(el, "Enter");
		await expect
			.poll(() => screen.container.querySelector("[role=alert]")?.textContent)
			.toContain("Title taken");
		expect(el.getAttribute("aria-invalid")).toBe("true");
		fail = false;
		await key(el, "Enter");
		await expect.poll(() => input(screen.container)).toBeNull();
		expect(onCellEdit).toHaveBeenCalledTimes(2);
	});

	it("never opens the row, and does not touch the other cells", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onRowClick = vi.fn();
		const screen = await render(Harness, { props: { onCellEdit: () => {}, onRowClick } });
		const el = await open(screen.container, "Edit Title: Task 1");
		await userEvent.click(el);
		await key(el, "Enter");
		await expect.poll(() => input(screen.container)).toBeNull();
		expect(onRowClick).not.toHaveBeenCalled();
	});
});
