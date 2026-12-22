import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { detectCraft } from "./craft.ts";

const real = Element.prototype.getBoundingClientRect;
beforeEach(() => {
	Element.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 200, 40);
});
afterEach(() => {
	Element.prototype.getBoundingClientRect = real;
	document.body.replaceChildren();
});

const stat = (value: string) => `<dl><dt>Visits</dt><dd style="font-size:28px">${value}</dd></dl>`;
const chart = (state: string) => `<div><div data-ca-chart-state="${state}">No data yet</div></div>`;
const run = async (html: string) => {
	document.body.innerHTML = `<main>${html}</main>`;
	return (await detectCraft(window, { only: ["zero-wall"] })).map((f) => f.message);
};

describe("zero-wall (#2235)", () => {
	it("reports zero stats beside an empty chart, once", async () => {
		expect(
			await run(`<section>${stat("0")}${stat("0%")}${stat("R$ 0,00")}${chart("empty")}</section>`)
		).toEqual(["3 numbers that read zero and an empty chart say the same thing"]);
	});

	it("accepts one number that is not zero, one zero alone, a chart with data and one with a next step", async () => {
		expect(await run(stat("0") + stat("12") + chart("empty"))).toEqual([]);
		expect(await run(stat("0") + chart("empty"))).toEqual([]);
		expect(await run(stat("0") + stat("0") + "<canvas></canvas>")).toEqual([]);
		expect(await run(stat("0") + stat("0") + chart("custom"))).toEqual([]);
	});
});
