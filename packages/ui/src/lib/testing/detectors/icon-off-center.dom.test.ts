import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { iconOffCenterInPage } from "./icon-off-center.ts";

// happy-dom lays nothing out: each box is `data-r="left top width height"`, the text's from its parent's `data-t`.
const selector = (window as { __caSel?: unknown }).__caSel;
afterEach(() => {
	mock.restore();
	Object.assign(window, { __caSel: selector });
	document.body.replaceChildren();
});

async function found(html: string) {
	document.body.innerHTML = html;
	const rect = (e: Element | null | undefined, name = "data-r") => {
		const [x = 0, y = 0, w = 0, h = 0] = (e?.getAttribute(name) ?? "").split(" ").map(Number);
		return new DOMRect(x, y, w, h);
	};
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		return rect(this);
	});
	spyOn(Range.prototype, "getClientRects").mockImplementation(function (this: Range) {
		return [rect(this.startContainer.parentElement, "data-t")] as unknown as DOMRectList;
	});
	Object.assign(window, { __caSel: (e: Element) => e.tagName });
	return iconOffCenterInPage().map((f) => f.message);
}

const button = (icon: string, text = "28 10 40 20") =>
	`<button data-r="0 0 80 40"><span data-t="${text}"><svg data-r="${icon}"></svg> Back</span></button>`;

describe("icon-off-center (#3077)", () => {
	it("reports an icon whose centre is more than 1px from the text's", async () => {
		expect(await found(button("10 8 14 14"))).toEqual([
			`the icon sits 5px above the centre of "Back"`,
		]);
	});

	it.each([
		["centred", button("10 13 14 14")],
		["off by a pixel", button("10 14 14 14")],
		["above the label, as in a bottom bar", button("30 0 14 8")],
		["on the middle of a wrapped label", button("10 23 14 14", "28 10 40 40")],
		["alone", `<button data-r="0 0 40 40"><svg data-r="10 8 14 14"></svg></button>`],
	])("leaves an icon %s", async (_, html) => {
		expect(await found(html)).toEqual([]);
	});
});
