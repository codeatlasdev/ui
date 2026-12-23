import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SimpleTable from "./Table.svelte";
import { headerLabels } from "./table-dom.ts";

const snippet = (html: string) => createRawSnippet(() => ({ render: () => html }));

describe("SimpleTable totals and empty (#2487)", () => {
	it("says `empty` across every column", async () => {
		const { container } = render(SimpleTable, {
			children: snippet("<thead><tr><th>Month</th><th>Target</th></tr></thead>"),
			empty: snippet("<span>No months yet</span>"),
		});
		const cell = container.querySelector<HTMLTableCellElement>(".ca-table-empty-body td")!;
		expect(cell.textContent).toBe("No months yet");
		expect(cell.colSpan).toBe(2);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("captions the totals in cards like any row", () => {
		document.body.innerHTML = `<table><thead><tr><th>Month</th><th>Target</th></tr></thead>
			<tbody><tr><td>May</td><td>1</td></tr></tbody><tfoot><tr><td>Total</td><td>9</td></tr></tfoot></table>`;
		headerLabels(document.querySelector("table")!)();
		expect(document.querySelector<HTMLElement>("tfoot td:nth-child(2)")!.dataset.label).toBe(
			"Target"
		);
	});

	it("counts `colspan` when it captions a cell", () => {
		document.body.innerHTML = `<table><thead><tr><th>Month</th><th>Note</th><th>Target</th></tr></thead>
			<tfoot><tr><td colspan="2">Total</td><td>9</td></tr></tfoot></table>`;
		headerLabels(document.querySelector("table")!)();
		expect(document.querySelector<HTMLElement>("tfoot td:nth-child(2)")!.dataset.label).toBe(
			"Target"
		);
	});
});
