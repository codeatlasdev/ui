import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import { detect } from "../detectors.ts";

afterAll(layoutFromDataRect());
afterEach(() => document.body.replaceChildren());

/** Two lines of text with 1,200 px between them, and what stands there. */
const run = async (between: string) => {
	document.body.innerHTML = `<main data-r="0 0 390 1300"><p data-r="0 0 300 20">Styles</p>${between}<p data-r="0 1220 300 20">Next</p></main>`;
	return (await detect(window, { only: ["empty-band"] })).length;
};

describe("empty-band and a picture made of components (#2416)", () => {
	it("reports a stretch with nothing in it", async () => {
		expect(await run("")).toBe(1);
	});

	it("counts a painted sample that is inert: the eye sees it", async () => {
		expect(
			await run(
				`<div inert aria-hidden="true" data-r="0 40 390 1160" style="background-color:rgb(250, 250, 250)"></div>`
			)
		).toBe(0);
	});

	it("still reports an inert box that draws nothing or is hidden", async () => {
		expect(await run(`<div inert data-r="0 40 390 1160"></div>`)).toBe(1);
		expect(
			await run(
				`<div inert data-r="0 40 390 1160" style="visibility:hidden;background-color:rgb(250, 250, 250)"></div>`
			)
		).toBe(1);
	});
});
