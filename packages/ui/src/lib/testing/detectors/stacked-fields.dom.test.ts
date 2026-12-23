import { afterAll, afterEach, beforeEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import {
	holdWindowSize,
	releaseWindowSize,
} from "../../../../tests/_helpers/dom-layer/window-size.ts";
import { detectCraft } from "./craft.ts";

afterAll(layoutFromDataRect());
beforeEach(() => holdWindowSize(1440));
afterEach(() => {
	releaseWindowSize();
	document.body.replaceChildren();
});

const field = (top: number, width = 1132) => `<input data-r="16 ${top} ${width} 36">`;
const stack = field(100) + field(150) + field(200) + field(250);
const run = async (html: string) => {
	document.body.innerHTML = `<main data-r="0 0 1440 900">${html}</main>`;
	return (await detectCraft(window, { only: ["stacked-fields"] })).map((f) => f.message);
};

describe("stacked-fields (#2609)", () => {
	it("reports full-width filters one under the other", async () => {
		expect(await run(`<div data-r="16 100 1132 186">${stack}</div>`)).toEqual([
			"4 filters take 4 lines",
		]);
	});

	it("is silent on a form, a dialog, a row, one field and a phone", async () => {
		expect(await run(`<form>${stack}</form>`)).toEqual([]);
		expect(await run(`<div role="dialog">${stack}</div>`)).toEqual([]);
		expect(await run(`<section class="ca-form-section">${stack}</section>`)).toEqual([]);
		expect(await run(`<div class="ca-app-form">${stack}</div>`)).toEqual([]);
		expect(await run(field(100, 200) + field(100, 200))).toEqual([]);
		expect(await run(field(100))).toEqual([]);
		holdWindowSize(390);
		expect(await run(stack)).toEqual([]);
	});
});
