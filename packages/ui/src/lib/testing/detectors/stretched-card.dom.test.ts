import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import { detect } from "../detectors.ts";

afterAll(layoutFromDataRect());
afterEach(() => document.body.replaceChildren());

const card = (x: number, textHeight: number, busy = false) =>
	`<section data-r="${x} 0 300 370" style="background-color:rgb(255, 255, 255)"><h3 data-r="${x} 0 200 18">Customers</h3><div ${busy ? 'aria-busy="true"' : ""} data-r="${x} 0 300 ${textHeight}"><p data-r="${x} 0 300 ${textHeight}">Marta Lopes</p></div></section>`;
const run = async (short: string) => {
	document.body.innerHTML = `<main data-r="0 0 640 400" style="display:grid">${short}${card(320, 360)}</main>`;
	return (await detect(window, { only: ["stretched-card"] })).length;
};

describe("stretched-card beside a card that is loading (#2416)", () => {
	it("reports a short card that a tall neighbour stretched", async () => {
		expect(await run(card(0, 18))).toBe(1);
	});

	it("waits for a card that is still loading: its skeleton is not its content", async () => {
		expect(await run(card(0, 18, true))).toBe(0);
	});

	it("counts a picture by its role: a chart below the fold has no canvas yet", async () => {
		const chart = `<section data-r="0 0 300 370" style="background-color:rgb(255, 255, 255)"><h3 data-r="0 0 200 18">Revenue</h3><div role="img" aria-label="Revenue" data-r="0 40 300 300"></div></section>`;
		expect(await run(chart)).toBe(0);
	});
});
