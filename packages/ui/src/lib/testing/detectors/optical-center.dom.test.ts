import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import { detect } from "../detectors.ts";

const restore = layoutFromDataRect();
// happy-dom draws nothing: a face whose capitals are 7 px tall on a baseline 10 px under the top of the line.
const real = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = (() => ({
	measureText: () => ({ fontBoundingBoxAscent: 10, actualBoundingBoxAscent: 7 }),
})) as never;
afterAll(() => {
	HTMLCanvasElement.prototype.getContext = real;
	restore();
});
afterEach(() => document.body.replaceChildren());

const run = async (inside: string) => {
	document.body.innerHTML = `<button data-r="0 0 48 48">${inside}</button>`;
	return (await detect(window, { only: ["optical-center"] })).length;
};
const icon = '<svg data-r="14 14 20 20" aria-label="Crew"></svg>';

describe("optical-center and a count on the corner of an icon button (#2670)", () => {
	it("does not take the positioned count for the label", async () => {
		const count = '<b data-r="34 2 10 14">3</b>';
		expect(await run(`${icon}<span style="position:absolute" data-r="34 2 10 14">3</span>`)).toBe(
			0
		);
		expect(
			await run(`${icon}<span style="position:absolute" data-r="34 2 10 14">${count}</span>`)
		).toBe(0);
	});

	it("still reports a label off the middle, positioned or not", async () => {
		expect(await run('<span data-r="4 2 40 14">Send</span>')).toBe(1);
		expect(await run('<span style="position:absolute" data-r="4 2 40 14">Send</span>')).toBe(1);
	});
});
