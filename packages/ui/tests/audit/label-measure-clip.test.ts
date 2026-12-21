import { afterAll, afterEach, describe, expect, it, spyOn } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const { detect } = await import("../../src/lib/testing/detectors.ts");

// #1867: a pannable canvas lays nodes past its viewport, which `overflow: hidden` keeps off screen. A node wholly
// past that box is not on screen, so it is not "cut by an edge"; a node across the box's edge still is. happy-dom
// has no layout and computes no `overflow`: a box is its `data-r="left top width height"`, a text's rects are its
// parent's box, and the canvas gets its `overflow: hidden` here.
const box = (el: Element | null) =>
	(el as HTMLElement | null)?.dataset?.r?.split(" ").map(Number) ?? [0, 0, 0, 0];
Element.prototype.getBoundingClientRect = function (this: Element) {
	const [x, y, w, h] = box(this);
	return new DOMRect(x, y, w, h);
};
Range.prototype.getClientRects = function (this: Range) {
	const [x, y, w, h] = box(this.startContainer.parentElement);
	return [new DOMRect(x, y, w, h)] as unknown as DOMRectList;
};

afterEach(() => document.body.replaceChildren());

async function labels(nodes: string) {
	Object.defineProperty(window, "innerWidth", { value: 1024, configurable: true });
	document.body.innerHTML = `<main data-r="0 0 1024 700"><div id="canvas" data-ca-canvas data-r="0 0 1000 600">${nodes}</div></main>`;
	const canvas = document.getElementById("canvas");
	const real = window.getComputedStyle.bind(window);
	const css = spyOn(window, "getComputedStyle").mockImplementation(
		(e: Element, p?: string | null) => {
			const s = real(e, p);
			if (e !== canvas) return s;
			return new Proxy(s, {
				get: (t, k) => {
					if (k === "overflow") return "hidden";
					const v = Reflect.get(t, k);
					return typeof v === "function" ? v.bind(t) : v;
				},
			});
		}
	);
	const found = await detect(window, { only: ["label-measure"] });
	css.mockRestore();
	return found.map((f) => f.message);
}

describe("label-measure and a clipping box (#1867)", () => {
	it("does not call a node wholly past the canvas viewport cut", async () => {
		expect(await labels(`<div class="node-label" data-r="1100 100 120 20">Far node</div>`)).toEqual(
			[]
		);
	});

	it("still reports a node across the edge of the window", async () => {
		expect(await labels(`<div class="node-label" data-r="950 200 120 20">Edge node</div>`)).toEqual(
			['"Edge node" is cut by an edge']
		);
	});
});
