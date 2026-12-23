import { describe, expect, it } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SpreadsheetGrid from "./SpreadsheetGrid.svelte";
import type { SpreadsheetStructureChange } from "./spreadsheet-types.ts";

const columns = [
	{ id: "a", header: "Size" },
	{ id: "b", header: "Price", type: "number" as const },
];
const rows = [
	{ a: "S", b: 1 },
	{ a: "M", b: 2 },
];

function setup(props: Record<string, unknown> = {}) {
	const changes: SpreadsheetStructureChange[] = [];
	const view = render(SpreadsheetGrid, {
		label: "Prices",
		columns,
		rows,
		editableHeaders: true,
		addRows: true,
		addColumns: true,
		removable: true,
		reorderable: true,
		rowMarker: { label: "Highlight", key: "marked" },
		onStructureChange: (c: SpreadsheetStructureChange) => changes.push(c),
		...props,
	});
	const button = (name: string) => byRole(view.container, "button", { name, exact: true });
	return { ...view, changes, button, last: () => changes.at(-1)! };
}

describe("SpreadsheetGrid structure (#2498)", () => {
	it("adds, removes, moves and marks rows and columns", async () => {
		const { container, button, last } = setup();
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(button("Add row"));
		expect(last().rows).toHaveLength(3);
		await click(button("Add column"));
		expect(last().columns.map((c) => c.id)).toEqual(["a", "b", "col-3"]);
		await click(button("Move row 1 down"));
		expect(last().rows.map((r) => r.a)).toEqual(["M", "S"]);
		await click(button("Remove row 1"));
		expect(last().rows.map((r) => r.a)).toEqual(["M"]);
		await click(button("Highlight, row 2"));
		expect(last().rows[1]).toEqual({ a: "M", b: 2, marked: 1 });
		await click(button("Remove column Price"));
		expect(last()).toMatchObject({ kind: "remove-column", columns: [{ id: "a" }] });
		expect(last().rows[0]).toEqual({ a: "S" });
	});

	it("renames a header, and Enter on the last row adds one", async () => {
		const { container, changes, last } = setup();
		const name = container.querySelector<HTMLInputElement>("thead input")!;
		name.value = "Width";
		name.dispatchEvent(new Event("change", { bubbles: true }));
		expect(last().columns[0]!.header).toBe("Width");
		const cell = container.querySelector<HTMLElement>('[data-cell="1:0"]')!;
		cell.focus();
		await press(cell, "Enter");
		flushSync();
		const input = cell.querySelector("input")!;
		input.value = "XL";
		input.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((done) => setTimeout(done)); // the binding reads the draft after a tick
		await press(input, "Enter");
		flushSync();
		expect(changes.at(-1)!.kind).toBe("add-row");
		expect(last().rows.map((r) => r.a ?? "")).toEqual(["S", "XL", ""]);
	});

	it("grows the grid with a paste past the edge", () => {
		const { container, last } = setup();
		const cell = container.querySelector<HTMLElement>('[data-cell="1:1"]')!;
		const e = new Event("paste", { bubbles: true, cancelable: true });
		Object.defineProperty(e, "clipboardData", { value: { getData: () => "5\tx\n6\ty" } });
		cell.focus();
		cell.dispatchEvent(e);
		flushSync();
		expect(last().columns).toHaveLength(3);
		expect(last().rows.slice(1)).toEqual([
			{ a: "M", b: 5, "col-3": "x" },
			{ b: 6, "col-3": "y" },
		]);
	});

	it("changes nothing when read-only", () => {
		const { container, changes } = setup({ readonly: true });
		expect(container.querySelectorAll("button, thead input")).toHaveLength(0);
		const cell = container.querySelector<HTMLElement>('[data-cell="1:1"]')!;
		const e = new Event("paste", { bubbles: true, cancelable: true });
		Object.defineProperty(e, "clipboardData", { value: { getData: () => "5\tx\n6\ty" } });
		cell.dispatchEvent(e);
		flushSync();
		expect(changes).toHaveLength(0);
	});

	it("drops a refused edit when the shape changes", async () => {
		const { container, button } = setup();
		const cell = container.querySelector<HTMLElement>('[data-cell="0:1"]')!;
		cell.focus();
		await press(cell, "Enter");
		flushSync();
		const input = cell.querySelector("input")!;
		input.value = "abc";
		input.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((done) => setTimeout(done)); // the binding reads the draft after a tick
		await press(input, "Enter");
		await click(button("Remove row 1"));
		expect(container.querySelector("tbody input")).toBeNull();
	});

	it("leaves a `headerCell` as the header's own content when there is nothing to add", () => {
		const { container } = render(SpreadsheetGrid, {
			label: "Prices",
			columns,
			rows,
			headerCell: createRawSnippet(() => ({ render: () => "<b>Size</b>" })),
		});
		expect(container.querySelector("thead b")!.parentElement!.tagName).toBe("TH");
	});

	it("counts text dropped by a number column of a new row as skipped", async () => {
		const { container } = setup();
		const cell = container.querySelector<HTMLElement>('[data-cell="1:1"]')!;
		const e = new Event("paste", { bubbles: true, cancelable: true });
		Object.defineProperty(e, "clipboardData", { value: { getData: () => "5\nabc" } });
		cell.focus();
		cell.dispatchEvent(e);
		const said = () => document.querySelector("[data-ca-announcer=polite]")?.textContent;
		await until(() => said()?.includes("skipped") || null);
		expect(said()).toContain("1 cell pasted, 1 skipped");
	});
});
