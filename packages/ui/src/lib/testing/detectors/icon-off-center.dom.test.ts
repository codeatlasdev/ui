import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { iconOffCenterInPage } from "./icon-off-center.ts";

// happy-dom lays nothing out: each box is `data-r="left top width height"`, the text's from its parent's `data-t`.
// The font's metrics are pinned: capitals centre 1px above the middle of the line.
const selector = (window as { __caSel?: unknown }).__caSel;
afterEach(() => {
	mock.restore();
	Object.assign(window, { __caSel: selector });
	document.body.replaceChildren();
});

function found(html: string) {
	document.body.innerHTML = html;
	Object.assign(window, { __caSel: (e: Element) => e.tagName });
	const rect = (e: Element | null | undefined, name = "data-r") => {
		const [x = 0, y = 0, w = 0, h = 0] = (e?.getAttribute(name) ?? "").split(" ").map(Number);
		return new DOMRect(x, y, w, h);
	};
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		return rect(this);
	});
	spyOn(Range.prototype, "getClientRects").mockImplementation(function (this: Range) {
		// `data-t="rect|rect"`: a text of two lines.
		const at = this.startContainer.parentElement as Element;
		const lines = (at.getAttribute("data-t") ?? "").split("|");
		return lines.map((l) => {
			const [x = 0, y = 0, w = 0, h = 0] = l.split(" ").map(Number);
			return new DOMRect(x, y, w, h);
		}) as unknown as DOMRectList;
	});
	spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
		measureText: () => ({
			fontBoundingBoxAscent: 16,
			fontBoundingBoxDescent: 4,
			actualBoundingBoxAscent: 10,
		}),
	} as never);
	return iconOffCenterInPage().map((f) => f.message);
}

// Text line 10..30: its middle is 20, its capitals' centre 21. A 14px icon centred at 20 starts at 13.
const text = 'data-t="28 10 40 20"';
const row = (tag: string, icon: string, t = text) =>
	`<${tag} data-r="0 0 80 40" ${t}><svg data-r="${icon}"></svg> Back</${tag}>`;

describe("icon-off-center (#3077)", () => {
	it.each(["button", "a", "li", "label", "div"])(
		"reports a %s whose icon is off its line",
		(tag) => {
			expect(found(row(tag, "10 11 14 14"))).toEqual([
				`the icon sits 3px above the centre of "Back"`,
			]);
		}
	);

	it("reports a wrapped icon, and one 0.6px off the capitals", () => {
		expect(
			found(
				`<button data-r="0 0 80 40" ${text}><span><svg data-r="10 8 14 14"></svg></span> Back</button>`
			)
		).toHaveLength(1);
		expect(found(row("button", "10 14.6 14 14"))).toHaveLength(1);
	});

	it.each([
		["half a pixel off the capitals", row("button", "10 14.5 14 14")],
		["on the capitals", row("button", "10 14 14 14")],
		[
			"centred in a row that centres its line too",
			row("button", "10 13 14 14", 'data-t="28 9.4 40 20"'),
		],
		["above the label, as in a bottom bar", row("button", "30 0 14 8")],
		["far from the text", row("div", "200 2 14 14")],
		["on top of a hidden label", row("div", "30 2 14 14")],
		["beside a text of two lines", row("div", "10 2 14 14", 'data-t="28 0 40 20|28 22 40 20"')],
		["much taller than the text", row("div", "0 0 26 48")],
		["alone", `<button data-r="0 0 40 40"><svg data-r="10 8 14 14"></svg></button>`],
		[
			"that is a picture, not an icon",
			`<div data-r="0 0 80 40" ${text}><img data-r="0 0 26 26" alt=""> Ana</div>`,
		],
		[
			"inside a sentence",
			`<p data-r="0 0 300 40" ${text}>Press <svg data-r="10 8 14 14"></svg> to go</p>`,
		],
	])("leaves an icon %s", (_, html) => {
		expect(found(html)).toEqual([]);
	});
});
