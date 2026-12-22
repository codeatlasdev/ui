import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { detectCraft } from "./craft.ts";

// happy-dom lays nothing out: `data-r="x y w h"` is the box of an element, and of the text in it.
const real = Element.prototype.getBoundingClientRect;
const range = Range.prototype.getBoundingClientRect;
const box = (el: Element | null) => {
	const [x = 0, y = 0, w = 0, h = 0] = (el?.getAttribute("data-r") ?? "").split(" ").map(Number);
	return new DOMRect(x, y, w, h);
};
beforeEach(() => {
	Element.prototype.getBoundingClientRect = function (this: Element) {
		return box(this);
	};
	Range.prototype.getBoundingClientRect = function (this: Range) {
		return box(this.startContainer.parentElement);
	};
});
afterEach(() => {
	Element.prototype.getBoundingClientRect = real;
	Range.prototype.getBoundingClientRect = range;
	document.body.replaceChildren();
});

const run = async (html: string) => {
	document.body.innerHTML = `<main data-r="0 0 800 900">${html}</main>`;
	return (await detectCraft(window, { only: ["touching-blocks"] })).map((f) => f.message);
};
const stack = (n: number, step: number, part: (y: number, i: number) => string) =>
	Array.from({ length: n }, (_, i) => part(i * step, i)).join("");
/** A labelled field 60px tall: the label, then the box to the bottom edge. */
const field = (y: number, i: number) =>
	`<div data-r="20 ${y} 400 60"><label data-r="20 ${y} 60 18">Field ${i}</label><input data-r="20 ${y + 24} 400 36"></div>`;
const card = (y: number, extra = "") =>
	`<section data-r="20 ${y} 400 100" style="background-color:rgb(255, 255, 255);border-radius:12px;${extra}">Plan</section>`;

describe("touching-blocks (#2268)", () => {
	it("reports a label that sits on the field above it, once per column", async () => {
		expect(await run(stack(5, 60, field))).toEqual([
			'5 fields too close: the label "Field 1" is 0px under the field above it and 6px over its own',
		]);
	});

	it("measures from the box that is painted, not from a bare input inside it", async () => {
		const boxed = (y: number, i: number) =>
			`<div data-r="20 ${y} 400 60"><label data-r="20 ${y} 60 18">Field ${i}</label><div data-r="20 ${y + 24} 400 36" style="border:1px solid rgb(0, 0, 0)"><input data-r="30 ${y + 34} 380 15" style="border:0;background-color:transparent"></div></div>`;
		expect(await run(stack(2, 61, boxed))).toEqual([
			'2 fields too close: the label "Field 1" is 1px under the field above it and 6px over its own',
		]);
		// 5px of air, and the label is still nearer to the field above.
		expect(await run(stack(2, 65, boxed))).toHaveLength(1);
		expect(await run(stack(2, 72, boxed))).toEqual([]);
	});

	it("reports it through the wrapper of each field", async () => {
		expect(
			await run(
				stack(
					2,
					62,
					(y, i) =>
						`<div data-r="20 ${y} 400 60"><p data-r="20 ${y} 400 60">${field(y, i)}</p></div>`
				)
			)
		).toHaveLength(1);
	});

	it("reports two rounded cards that touch", async () => {
		expect(await run(stack(3, 100, (y) => card(y)))).toEqual(["3 cards with 0px between them"]);
	});

	it("accepts air, fields side by side, joined boxes, rows of a table, and choices in a list", async () => {
		expect(await run(stack(5, 76, field))).toEqual([]);
		expect(await run(stack(3, 116, (y) => card(y)))).toEqual([]);
		expect(await run(field(0, 0) + field(0, 1).replaceAll('"20 ', '"440 '))).toEqual([]);
		expect(
			await run(card(0, "border-radius:12px 12px 0 0") + card(100, "border-radius:0 0 12px 12px"))
		).toEqual([]);
		expect(
			await run(
				`<table data-r="0 0 800 300"><tbody data-r="0 0 800 300">${stack(3, 60, (y, i) => `<tr data-r="0 ${y} 800 60"><td data-r="0 ${y} 800 60">${field(y, i)}</td></tr>`)}</tbody></table>`
			)
		).toEqual([]);
		expect(await run(stack(4, 60, field).replaceAll("<input", '<input type="checkbox"'))).toEqual(
			[]
		);
	});

	it("accepts a hidden field between two others", async () => {
		expect(
			await run(field(0, 0) + `<div style="display:none">${field(60, 1)}</div>` + field(80, 2))
		).toEqual([]);
	});
});
