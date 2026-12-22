import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { detect } from "../detectors.ts";

const real = Element.prototype.getBoundingClientRect;
const width = innerWidth;
const setWidth = (value: number) =>
	Object.defineProperty(window, "innerWidth", { configurable: true, value });
beforeEach(() => {
	setWidth(390);
	Element.prototype.getBoundingClientRect = function (this: Element) {
		const [x, y, w, h] = (this.getAttribute("data-at") ?? "0 0 390 800").split(" ").map(Number);
		return new DOMRect(x, y, w, h);
	};
});
afterEach(() => {
	Element.prototype.getBoundingClientRect = real;
	setWidth(width);
	document.body.replaceChildren();
});

/** An icon button: a 44px hit area whose right edge is 4px from the screen's, around a 20px glyph. */
const run = async (glyph: string, style = "border: 1px solid transparent") => {
	document.body.innerHTML = `<button aria-label="Export" style="${style}" data-at="342 2 44 44"><svg data-at="${glyph}"></svg></button>`;
	return (await detect(window, { only: ["gutter"] })).map(
		(f) => f.selector?.split(" > ").pop()?.split(":")[0]
	);
};

describe("gutter and a ghost icon button (#2416)", () => {
	it("measures the glyph, not the hit area, of a control that paints nothing", async () => {
		expect(await run("354 14 20 20")).toEqual([]);
	});

	it("still reports a glyph inside the gutter", async () => {
		expect(await run("364 14 20 20")).toContain("button");
	});

	it("skips the glyph that is not drawn: a theme button swaps its sun for a moon", async () => {
		document.body.innerHTML =
			'<button aria-label="Theme" style="border: 1px solid transparent; overflow-x: visible" data-at="334 4 44 44"><svg data-at="0 0 0 0"></svg><svg data-at="346 16 20 20"></svg></button>';
		expect(await detect(window, { only: ["gutter"] })).toEqual([]);
	});

	it("measures the box of a control with a fill, a border or a shadow", async () => {
		for (const style of [
			"background-color: rgb(0, 0, 0)",
			"border: 1px solid rgb(0, 0, 0)",
			"box-shadow: 0 0 0 1px black",
		])
			expect(await run("354 14 20 20", style)).toEqual(["button"]);
	});
});
