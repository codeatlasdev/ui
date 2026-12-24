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
	for (const n of ["scrollHeight", "clientHeight"])
		Reflect.deleteProperty(document.documentElement, n);
	document.body.replaceChildren();
});

const heights = (el: Element, scroll: number, client: number) => {
	Object.defineProperty(el, "scrollHeight", { value: scroll, configurable: true });
	Object.defineProperty(el, "clientHeight", { value: client, configurable: true });
};
/** `data-s="scrollHeight clientHeight"` on an element, `page` for the document. */
const run = async (body: string, page?: [number, number]) => {
	document.body.innerHTML = body;
	if (page) heights(document.documentElement, ...page);
	for (const el of document.querySelectorAll<HTMLElement>("[data-s]"))
		heights(el, ...(el.dataset.s?.split(" ").map(Number) as [number, number]));
	return (await detectCraft(window, { only: ["frame"] })).map((f) => f.rule);
};

const words = (top: number) => `<p data-r="16 ${top} 300 20">Not found</p>`;
const stretched = `<div style="min-height: 800px; padding: 24px; box-sizing: border-box" data-r="0 56 390 800">${words(440)}</div>`;

describe("needless-scroll (#2823)", () => {
	const pane = (inner: string) =>
		`<div style="overflow-y: auto" data-s="856 744" data-r="0 56 390 744">${inner}</div>`;

	it("reports a pane that scrolls although its content fits", async () => {
		expect(await run(pane(stretched))).toEqual(["frame-needless-scroll"]);
	});

	it("leaves the margin under a page that nearly fills the screen", async () => {
		expect(await run(pane(words(60) + words(740)))).toEqual([]);
	});

	it("leaves a screen-high box its content has outgrown", async () => {
		const grown = `<div style="min-height: 700px" data-r="0 56 390 752">${words(60)}${words(760)}</div>`;
		expect(await run(pane(grown))).toEqual([]);
	});

	it("leaves content that is longer than the pane", async () => {
		expect(await run(pane(words(60) + words(820)))).toEqual([]);
	});

	it("counts the room a fixed bar takes from the page", async () => {
		const nav = `<div style="position: fixed" data-r="0 744 390 56"></div>`;
		const body = words(16) + words(720) + nav;
		expect(await run(body, [856, 800])).toEqual([]);
	});

	it("counts a sized box as content, as a virtual list is", async () => {
		expect(
			await run(pane(`<div style="height: 9000px" data-r="0 56 390 9000">${words(60)}</div>`))
		).toEqual([]);
	});
});

describe("phantom-scroll (#2618)", () => {
	const screen = (css: string) =>
		`<div style="min-height: 800px; padding: 24px; ${css}" data-r="0 0 390 848">${words(400)}</div>`;

	it("names the box whose padding is past the screen", async () => {
		expect(await run(screen("box-sizing: content-box"), [848, 800])).toEqual([
			"frame-phantom-scroll",
		]);
	});

	it("is not said of a border-box", async () => {
		const fits = screen("box-sizing: border-box").replace("390 848", "390 800");
		expect(await run(fits, [848, 800])).toEqual(["frame-needless-scroll"]);
	});
});

describe("double-scrollbar (#2823)", () => {
	const nested = (css: string, height = 600, over = 900) =>
		`<div style="overflow-y: auto" data-s="${over} 744" data-r="0 56 390 744">${words(60)}${words(1500)}<div style="overflow-y: auto; ${css}" data-s="900 ${height}" data-r="0 100 390 ${height}">${words(110)}${words(900)}</div></div>`;

	it("reports two tall boxes that scroll, one inside the other", async () => {
		expect(await run(nested(""))).toEqual(["frame-double-scrollbar"]);
	});

	it("leaves a short inner list and a layer of its own", async () => {
		expect(await run(nested("", 300))).toEqual([]);
		expect(await run(nested("position: fixed"))).toEqual([]);
		expect(await run(nested("position: sticky"))).toEqual([]);
	});

	it("leaves a boxed scroller in a long document", async () => {
		expect(await run(nested("", 600, 4000))).toEqual([]);
	});
});

describe("crowded-header (#2824)", () => {
	const button = (x: number, y = 16, attrs = "") =>
		`<button ${attrs} data-r="${x} ${y} 60 32">A</button>`;
	const header = (inner: string) =>
		`<div class="ca-page-shell__header" data-r="0 0 390 200"><h1 data-r="16 16 100 32">Orders</h1>${inner}</div>`;

	it("reports more than three controls", async () => {
		expect(await run(header(button(120) + button(180) + button(240) + button(300)))).toEqual([
			"frame-crowded-header",
		]);
	});

	it("reports more than two rows of them", async () => {
		expect(await run(header(button(16, 60) + button(16, 100) + button(16, 140)))).toEqual([
			"frame-crowded-header",
		]);
	});

	it("does not count the More menu", async () => {
		const more = `<span class="ca-page-shell__more">${button(300)}</span>`;
		expect(await run(header(button(120) + button(180) + button(240) + more))).toEqual([]);
	});
});
