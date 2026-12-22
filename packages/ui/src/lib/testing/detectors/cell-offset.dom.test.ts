import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { detectCraft } from "./craft.ts";

// happy-dom lays nothing out: an element starts at its `data-x` (or its closest one), and so does the text in it.
const real = Element.prototype.getBoundingClientRect;
const range = Range.prototype.getBoundingClientRect;
const at = (el: Element | null) =>
	new DOMRect(Number(el?.closest("[data-x]")?.getAttribute("data-x") ?? 0), 0, 60, 20);
beforeEach(() => {
	Element.prototype.getBoundingClientRect = function (this: Element) {
		return at(this);
	};
	Range.prototype.getBoundingClientRect = function (this: Range) {
		return at(this.startContainer.parentElement);
	};
});
afterEach(() => {
	Element.prototype.getBoundingClientRect = real;
	Range.prototype.getBoundingClientRect = range;
	document.body.replaceChildren();
});

const run = async (cells: string[], th = 'style="text-align:left"') => {
	document.body.innerHTML = `<table><thead><tr><th data-x="20" ${th}>Order</th></tr></thead><tbody>${cells
		.map((c) => `<tr><td data-x="20" style="display:table-cell">${c}</td></tr>`)
		.join("")}</tbody></table>`;
	return (await detectCraft(window, { only: ["cell-offset"] })).map((f) => f.message);
};
const link = (style = "") => `<a data-x="35" style="${style}">#1042</a>`;

describe("cell-offset (#2237)", () => {
	it("reports a column pushed in by a button nobody sees", async () => {
		expect(await run([link(), link()])).toEqual([
			'the values of "Order" start 15px to the right of their header',
		]);
	});

	it("accepts text in line, a painted box in line, an indent of some rows, and another alignment", async () => {
		expect(await run(["#1042", "#1041"])).toEqual([]);
		const chip = `<span data-x="20" style="background-color:rgb(200, 255, 200)"><b data-x="28">Paid</b></span>`;
		expect(await run([chip, chip])).toEqual([]);
		expect(await run(["Parent", link()])).toEqual([]);
		expect(await run([link(), link()], 'style="text-align:right"')).toEqual([]);
	});
});
