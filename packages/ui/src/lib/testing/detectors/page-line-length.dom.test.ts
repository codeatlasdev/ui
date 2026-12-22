import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { detectPage } from "./page.ts";

// #2289: a card in a list is a name, a next step and a value, each in a box of its own, not a paragraph of three
// short lines. happy-dom lays nothing out: a line here holds `PER_LINE` characters and every box starts a new one. It also
// has no default `inline` for a link, so the link says it.
const PER_LINE = 20;

function page(html: string) {
	document.body.innerHTML = `<main>${html}</main>`;
	const texts: Node[] = [];
	const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) texts.push(walker.currentNode);
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
		() => new DOMRect(0, 0, 240, 400)
	);
	spyOn(Range.prototype, "getClientRects").mockImplementation(function (this: Range) {
		const line = texts.indexOf(this.startContainer) * 10 + Math.floor(this.startOffset / PER_LINE);
		const x = (this.startOffset % PER_LINE) * 7;
		return [new DOMRect(x, line * 24, 7, 16)] as unknown as DOMRectList;
	});
}
const found = async () =>
	(await detectPage(window, { only: ["line-length"] })).map((f) => f.message);
const prose = "word ".repeat(16).trim();

afterEach(() => {
	mock.restore();
	document.body.replaceChildren();
});

describe("line-length on a narrow block (#2289)", () => {
	it("leaves a card whose texts sit in boxes of their own", async () => {
		page(
			"<ul><li><div>Northwind Bakery</div><div>Call back today</div><div>$4,200</div></li></ul>"
		);
		expect(await found()).toEqual([]);
	});

	it("reports a narrow paragraph, with a link in it or in a box of a list item", async () => {
		page(`<p>${prose}</p>`);
		expect(await found()).toEqual([expect.stringContaining("sets 20 characters per line")]);
		page(`<ul><li><div>${prose} <a href="/a" style="display:inline">a link</a></div></li></ul>`);
		expect(await found()).toEqual([expect.stringContaining("characters per line")]);
	});
});
