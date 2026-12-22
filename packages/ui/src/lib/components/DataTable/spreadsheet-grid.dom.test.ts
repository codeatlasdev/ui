import { describe, expect, it } from "bun:test";
import { createRawSnippet, flushSync } from "svelte";
import { checkA11y, press, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SpreadsheetGrid from "./SpreadsheetGrid.svelte";

const columns = [
	{ id: "a", header: "A" },
	{ id: "b", header: "B" },
];
const rows = [{ a: "" }, { a: "" }];
const cell = (root: HTMLElement, at: string) =>
	root.querySelector<HTMLElement>(`[data-cell="${at}"]`)!;

function paste(el: HTMLElement, text: string) {
	const e = new Event("paste", { bubbles: true, cancelable: true });
	Object.defineProperty(e, "clipboardData", { value: { getData: () => text } });
	el.focus();
	el.dispatchEvent(e);
	flushSync();
	return e;
}

describe("SpreadsheetGrid (#2370)", () => {
	it("hands the app the cells a paste could not place, and counts them", async () => {
		const changes: unknown[] = [];
		let overflow: unknown;
		const { container } = render(SpreadsheetGrid, {
			label: "Prices",
			columns,
			rows,
			onChange: (c: unknown[]) => changes.push(...c),
			onpasteoverflow: (cells: unknown) => (overflow = cells),
		});
		paste(cell(container, "1:1"), "1\t2\n3\n4");
		expect(changes).toHaveLength(1);
		expect(overflow).toEqual([
			{ row: 1, column: 2, value: "2" },
			{ row: 2, column: 1, value: "3" },
			{ row: 3, column: 1, value: "4" },
		]);
		const live = () => document.body.textContent ?? "";
		await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		expect(live()).toContain("1 cell pasted, 3 did not fit");
	});

	it("lets a header snippet hold a field: no grid keys, paste or copy", async () => {
		let changes = 0;
		const headerCell = createRawSnippet<[{ header: string }]>((c) => ({
			render: () => `<input aria-label="Name of ${c().header}">`,
		}));
		const { container } = render(SpreadsheetGrid, {
			label: "Prices",
			columns,
			rows,
			headerCell,
			onChange: () => changes++,
		});
		const input = container.querySelector("input")!;
		for (const key of ["a", "Delete", "ArrowDown", "Enter"]) await press(input, key);
		expect(paste(input, "x").defaultPrevented).toBe(false);
		expect(document.activeElement).toBe(input);
		expect(container.querySelectorAll("input")).toHaveLength(2);
		expect(changes).toBe(0);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("reports the selection on keyboard and pointer moves", async () => {
		const seen: string[] = [];
		const { container } = render(SpreadsheetGrid, {
			label: "Prices",
			columns,
			rows,
			onselectionchange: (b: { r0: number; r1: number; c0: number; c1: number }) =>
				seen.push(`${b.r0}${b.r1}${b.c0}${b.c1}`),
		});
		expect(seen).toEqual([]);
		cell(container, "0:0").focus();
		flushSync();
		await press(cell(container, "0:0"), "ArrowDown");
		await press(cell(container, "1:0"), "ArrowRight", { shiftKey: true });
		cell(container, "0:1").dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
		flushSync();
		expect(seen).toEqual(["0000", "1100", "1101", "0011"]);
	});
});
