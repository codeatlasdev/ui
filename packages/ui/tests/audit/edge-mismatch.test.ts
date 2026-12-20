import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());
afterEach(() => document.body.replaceChildren());

const { detect } = await import("../../src/lib/testing/detectors.ts");

// happy-dom has no layout: an element's box is its `data-r="left top width height"`, as measured in Chromium
// on a dialog of the kit's fields (#1902).
const box = (el: Element) => (el as HTMLElement).dataset?.r?.split(" ").map(Number) ?? [0, 0, 0, 0];
Element.prototype.getBoundingClientRect = function (this: Element) {
	const [x, y, w, h] = box(this);
	return new DOMRect(x, y, w, h);
};

const painted = 'style="border: 1px solid black"';
/** A `NumberField`: the painted wrap holds the input between its steppers; the label sits beside the wrap. */
const numberField = (y: number, width = 240) =>
	`<div class="ca-nf"><label class="ca-sr-only">Amount</label>
		<div ${painted} data-r="446 ${y} ${width} 30"><input data-r="480 ${y} ${width - 68} 30" /></div></div>`;
/** A `NumberField` with a unit `Select` as `suffix`: one field, a `role="group"` around both. */
const withUnit = (y: number, unitWidth = 110) =>
	`<div class="ca-nf" id="cooldown" role="group"><label class="ca-sr-only">Cooldown</label><div>
		<div ${painted} data-r="446 ${y} 122 30"><input data-r="480 ${y} 54 30" /></div>
		<div class="ca-sel"><label class="ca-sr-only">Unit</label>
			<button aria-haspopup="listbox" ${painted} data-r="576 ${y} ${unitWidth} 30">min</button></div></div></div>`;
const select = (y: number) =>
	`<div class="ca-sel"><label class="ca-sr-only">Missed</label>
		<button aria-haspopup="listbox" ${painted} data-r="446 ${y} 240 30">Run once</button></div>`;
const prompt = (left: number, width: number) =>
	`<div><label for="p">What should it do?</label><textarea id="p" data-r="${left} 620 ${width} 60"></textarea></div>`;

async function run(html: string, rule: "edge-mismatch" | "tight-stack" = "edge-mismatch") {
	document.body.innerHTML = `<dialog open data-r="200 100 700 640">${html}</dialog>`;
	return detect(window, { only: [rule] });
}
const edges = (html: string) => run(html);

describe("edge-mismatch", () => {
	it("names the field that leaves the column, not one of the column", async () => {
		const found = await edges(
			withUnit(357) + numberField(397) + numberField(437) + select(496) + prompt(272, 556)
		);
		expect(found.map((f) => [f.selector, f.message])).toEqual([
			[
				"#p",
				"the 5 fields of body:nth-of-type(1) > dialog:nth-of-type(1) do not share an edge: lefts differ by 174px, rights by 142px",
			],
		]);
	});

	it("measures an amount and its unit as one field, by the box around both", async () => {
		const column = numberField(397) + numberField(437) + select(496);
		expect(await edges(withUnit(357) + column)).toEqual([]);
		const wide = await edges(withUnit(357, 150) + column);
		expect(wide.map((f) => [f.selector, f.message?.replace(/.*share an edge: /, "")])).toEqual([
			["#cooldown", "lefts differ by 0px, rights by 40px"],
		]);
	});

	it("tight-stack: an amount and its unit glued to the next field is glued", async () => {
		const found = await run(withUnit(357) + numberField(389) + numberField(440), "tight-stack");
		expect(found.map((f) => [f.selector, f.message])).toEqual([
			[
				"dialog:nth-of-type(1) > div:nth-of-type(2) > div:nth-of-type(1) > input:nth-of-type(1)",
				"fields of body:nth-of-type(1) > dialog:nth-of-type(1) are stacked 2px apart (at least 8px)",
			],
		]);
	});

	it("still skips a group whose fields share a row", async () => {
		const side = (x: number) =>
			`<div><label>Name</label><input ${painted} data-r="${x} 300 200 30" /></div>`;
		expect(await edges(side(446) + side(660) + numberField(397, 180))).toEqual([]);
	});
});
