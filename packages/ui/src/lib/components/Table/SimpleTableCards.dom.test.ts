import { describe, expect, it } from "bun:test";
import { headerLabels } from "./table-dom.ts";

/** One row under two headers; `cell` is the markup of the second cell. Returns that cell after the captions ran. */
function captioned(cell: string): HTMLElement {
	document.body.innerHTML = `<table><thead><tr><th>Rule</th><th>Fix</th></tr></thead>
		<tbody><tr><td>gap</td>${cell}</tr></tbody></table>`;
	headerLabels(document.querySelector("table") as HTMLTableElement)();
	return document.querySelector("tbody td:nth-child(2)") as HTMLElement;
}

// #2252: in cards mode each run of text and each element of a cell was a grid item of its own.
describe("SimpleTable cards: a cell of several pieces is one flow", () => {
	it("marks text beside inline elements", () => {
		expect(
			captioned("<td>Use <code>gap</code>, not <code>margin</code>.</td>").dataset
		).toMatchObject({
			cell: "flow",
			label: "Fix",
		});
		expect(captioned("<td><b>Paid</b> <small>today</small></td>").dataset.cell).toBe("flow");
	});

	it("leaves a cell of one value beside its caption", () => {
		for (const cell of [
			"<td>Paid</td>",
			"<td> <code>gap</code> </td>",
			'<td>3<span style="position:absolute">orders</span></td>',
			'<td><button>Edit</button><dialog style="display:none">Sure?</dialog></td>',
		])
			expect(captioned(cell).dataset.cell).toBeUndefined();
	});

	it("keeps the kind the author wrote", () => {
		expect(captioned('<td data-cell="multi"><i>a</i><i>b</i></td>').dataset.cell).toBe("multi");
	});
});
