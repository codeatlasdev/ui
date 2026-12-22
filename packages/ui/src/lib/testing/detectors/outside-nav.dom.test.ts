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

const run = async (inside: string, tag = "nav") => {
	document.body.innerHTML = `<${tag} data-r="0 0 52 800">${inside}</${tag}>`;
	return (await detectCraft(window, { only: ["outside-nav"] })).map((f) => f.message);
};

describe("outside-nav (#2238)", () => {
	it("reports a word that runs over the page, on either side", async () => {
		expect(await run('<b data-r="8 10 120 20">Acme Corp</b>')).toEqual([
			'"Acme Corp" is painted 76px outside its 52px nav',
		]);
		expect(await run('<b data-r="-30 10 80 20">Acme Corp</b>', "aside")).toEqual([
			'"Acme Corp" is painted 30px outside its 52px aside',
		]);
	});

	it("reports one bar once, with its worst text", async () => {
		const found = await run('<b data-r="8 10 60 20">Acme</b><i data-r="8 40 100 20">Search</i>');
		expect(found).toEqual(['"Search" and 1 more are painted 56px outside their 52px nav']);
	});

	it("accepts what fits, what is clipped, a layer over the page, and hidden text", async () => {
		expect(await run('<b data-r="8 10 40 20">Acme</b>')).toEqual([]);
		expect(
			await run(
				'<div style="overflow-x:hidden" data-r="0 0 52 40"><b data-r="8 10 120 20">Acme</b></div>'
			)
		).toEqual([]);
		expect(
			await run(
				'<ul style="position:absolute" data-r="52 0 200 200"><li data-r="60 10 120 20">Billing</li></ul>'
			)
		).toEqual([]);
		expect(await run('<b data-r="8 10 120 20" style="visibility:hidden">Acme</b>')).toEqual([]);
	});
});
