import { afterAll, afterEach, beforeEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import {
	holdWindowSize,
	releaseWindowSize,
} from "../../../../tests/_helpers/dom-layer/window-size.ts";
import { detectCraft } from "./craft.ts";

afterAll(layoutFromDataRect());
beforeEach(() => holdWindowSize(390, 800));
afterEach(() => {
	releaseWindowSize();
	document.body.replaceChildren();
});

const run = async (body: string) => {
	document.body.innerHTML = body;
	return (await detectCraft(window, { only: ["frame"] })).map((f) => f.message);
};
const item = (y: number, h = 54) => `<li data-r="0 ${y} 240 ${h}">a</li>`;
const column = (inner: string, x = 0, width = 240, tag = "ul") =>
	`<${tag} data-r="${x} 0 ${width} 10800">${inner}</${tag}>`;
const full = column(item(0) + item(10746));
const board = (inner: string, css = "overflow-x: auto") =>
	`<div style="display: flex; ${css}" data-r="0 0 390 800">${inner}</div>`;

describe("runaway-height (#2616)", () => {
	it("reports an empty column stretched by its full neighbour", async () => {
		expect(await run(board(full + column("", 250)))).toEqual([
			"10800px tall with 10800px of it empty",
		]);
	});

	it("leaves full columns and a long article", async () => {
		expect(await run(board(full + column(item(10746), 250)))).toEqual([]);
		expect(
			await run(`<article data-r="0 0 390 9000"><p data-r="0 8980 390 20">end</p></article>`)
		).toEqual([]);
	});

	it("leaves a sidebar stretched beside a long page, sticky or not", async () => {
		const page = column(item(10746), 250, 900, "div");
		expect(await run(board(column(item(0), 0, 240, "aside") + page))).toEqual([]);
		expect(await run(board(column(item(0), 0, 240, "div") + page))).toEqual([]);
		// A phone: the side column and the content are as wide as each other.
		const half = column(item(10746), 250, 240, "div");
		expect(await run(board(column(item(0), 0, 240, "div") + half))).toEqual([]);
		expect(await run(board(full + column("", 250), ""))).toEqual([]);
	});

	it("leaves a box whose height the app set, as a virtual list does", async () => {
		const sized = `<ul style="height: 10800px" data-r="250 0 240 10800"></ul>`;
		expect(await run(board(full + sized))).toEqual([]);
	});
});
