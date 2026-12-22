import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { detectCraft } from "./craft.ts";

const real = Element.prototype.getBoundingClientRect;
const width = innerWidth;
beforeEach(() => {
	Element.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 60, 24);
	globalThis.getComputedStyle = ((el: Element, pseudo?: string) => {
		const cs = realStyle.call(window, el, pseudo);
		const bg = el.getAttribute("data-bg");
		return bg
			? new Proxy(cs, { get: (t, k) => (k === "backgroundColor" ? bg : Reflect.get(t, k)) })
			: cs;
	}) as typeof getComputedStyle;
	Object.defineProperty(window, "innerWidth", { configurable: true, value: 1280 });
});
afterEach(() => {
	globalThis.getComputedStyle = realStyle;
	Element.prototype.getBoundingClientRect = real;
	Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
	document.body.replaceChildren();
});

const TEXT = "Order one thousand and forty two from Ana Souza, paid today. ".repeat(4);
// happy-dom drops the wide-gamut colours a browser reports, so a box names its own.
const realStyle = window.getComputedStyle;
const run = async (content: string, around = "") => {
	document.body.innerHTML = `<main><h1>Orders</h1><p>${TEXT}</p>${content}</main>${around}`;
	return (await detectCraft(window, { only: ["colorless-screen"] })).map((f) => f.severity);
};
const box = (color: string, inner = "AS") => `<span data-bg="${color}">${inner}</span>`;

describe("colorless-screen (#2237)", () => {
	it("reports a screen where only the button and the status have a colour", async () => {
		expect(
			await run(`<button style="background-color:rgb(200, 60, 0)">Save</button>
				<span role="status" style="background-color:rgb(200, 255, 200)">Paid</span>
				${box("rgb(240, 240, 238)")}
				<svg style="color:rgb(90, 90, 90)"></svg>`)
		).toEqual(["warn"]);
	});

	it("passes with one mark: a picture, a coloured icon, or a coloured box that names something", async () => {
		for (const mark of [
			`<img src="data:," alt="Mug" />`,
			"<canvas></canvas>",
			`<svg style="color:rgb(0, 90, 200)"></svg>`,
			box("rgb(200, 220, 255)"),
			box("oklch(0.88 0.08 257)"),
			box("oklab(0.6 0.01 -0.15 / 0.14)"),
			box("color(srgb 0.2 0.4 0.9 / 0.14)", "<svg></svg>"),
		])
			expect(await run(mark), mark).toEqual([]);
	});

	it("leaves alone a page to read, one that loads, a sign-up, a short message and a phone", async () => {
		expect(await run("", "<footer>Company</footer>")).toEqual([]);
		expect(await run(`<div aria-busy="true"></div>`)).toEqual([]);
		expect(await run(`<input type="password" />`)).toEqual([]);
		document.body.innerHTML = "<main><h1>Page not found</h1><p>Go back home.</p></main>";
		expect(await detectCraft(window, { only: ["colorless-screen"] })).toEqual([]);
		Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
		expect(await run("")).toEqual([]);
	});
});
