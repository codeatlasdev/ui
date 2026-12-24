import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const { findMaskBoxes } = await import("../../src/lib/feedback/mask.js");

// happy-dom measures nothing: every element and text gets the box its `data-y` (or its parent's) says.
const at = (node: Node): DOMRect => {
	const el = (node.nodeType === 1 ? node : node.parentNode) as Element;
	const y = Number((el as Element).getAttribute?.("data-y") ?? 0);
	return { left: 0, top: y, width: 10, height: 10 } as DOMRect;
};
Element.prototype.getBoundingClientRect = function (this: Element) {
	return at(this);
};
document.createRange = () => {
	let node: Node;
	return {
		selectNodeContents: (n: Node) => (node = n),
		getClientRects: () => [at(node)],
	} as unknown as Range;
};

const ys = () => findMaskBoxes(document.body, "[data-x]").map((b) => b.y);
beforeEach(() => (document.body.innerHTML = ""));

describe("findMaskBoxes", () => {
	it("covers where a scrolled container's content is drawn: unscrolled", () => {
		document.body.innerHTML = '<div id="s"><input data-y="5"><p data-y="7">a@b.com</p></div>';
		(document.getElementById("s") as HTMLElement).scrollTop = 100;
		expect(ys()).toEqual(expect.arrayContaining([105, 107]));
	});

	it("looks inside an open shadow root", () => {
		const host = document.body.appendChild(document.createElement("div"));
		host.attachShadow({ mode: "open" }).innerHTML = '<input data-y="3"><b data-y="4">a@b.com</b>';
		expect(ys()).toEqual([3, 4]);
	});

	it("hides a whole iframe and a plaintext-only field", () => {
		document.body.innerHTML =
			'<iframe data-y="1"></iframe><div contenteditable="plaintext-only" data-y="2">x</div>';
		expect(ys()).toEqual([1, 2]);
	});

	it("finds a card number split across elements", () => {
		document.body.innerHTML =
			'<div><span data-y="1">4111</span> <span data-y="2">1111</span> <span data-y="3">1111</span> <span data-y="4">1111</span></div><p data-y="9">12 items</p>';
		expect(ys()).toEqual([1, 2, 3, 4]);
	});

	it("hides what a masked element with no box holds", () => {
		document.body.innerHTML = '<div data-ca-mask data-y="0"><span data-y="6">secret</span></div>';
		const card = document.querySelector("[data-ca-mask]") as HTMLElement;
		card.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 }) as DOMRect;
		expect(ys()).toEqual([6]);
	});

	it("leaves ordinary numbers in neighbouring elements alone", () => {
		document.body.innerHTML = "<b>2026</b><b>12</b><b>1500</b>";
		expect(ys()).toEqual([]);
	});
});
