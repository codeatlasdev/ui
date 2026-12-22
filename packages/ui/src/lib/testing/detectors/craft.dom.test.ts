import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { type CraftDetectorName, detectCraft } from "./craft.ts";

// happy-dom lays nothing out: a box is its `data-r="x y w h"`, and the document is two screens tall.
const real = Element.prototype.getBoundingClientRect;
beforeAll(() => {
	Element.prototype.getBoundingClientRect = function (this: Element) {
		const [x, y, w, h] = (this.getAttribute("data-r") ?? "0 0 100 40").split(" ").map(Number);
		return new DOMRect(x, y, w, h);
	};
	Object.defineProperty(document.documentElement, "scrollHeight", {
		configurable: true,
		value: innerHeight * 2,
	});
});
afterEach(() => document.body.replaceChildren());
afterAll(() => {
	Element.prototype.getBoundingClientRect = real;
	Reflect.deleteProperty(document.documentElement, "scrollHeight");
});

const run = async (name: CraftDetectorName, html: string) => {
	document.body.innerHTML = html;
	return (await detectCraft(window, { only: [name] })).map((f) => f.message);
};

describe("ua-appearance (#2240)", () => {
	it("reports a button and a field left with the browser's border", async () => {
		const [button] = await run(
			"ua-appearance",
			`<button style="padding:4px;border-radius:9px;border:2px outset rgb(0, 0, 0)">Copy</button>`
		);
		expect(button).toContain("2px outset border");
		expect(
			await run("ua-appearance", `<input style="border:2px inset rgb(118, 118, 118)" />`)
		).toHaveLength(1);
	});

	it("accepts a control the app draws, and a bevel nobody sees", async () => {
		for (const style of [
			"border:0;background:transparent",
			"border:1px solid rgb(0, 0, 0)",
			"border:2px outset rgba(0, 0, 0, 0)",
			"border:2px outset rgb(0, 0, 0);visibility:hidden",
		])
			expect(await run("ua-appearance", `<button style="${style}">Copy</button>`), style).toEqual(
				[]
			);
	});
});

describe("see-through-bar (#2247)", () => {
	const bar = (style: string, text = "Orders") =>
		`<main><header data-r="0 0 900 60" style="position:sticky;top:0;${style}">${text}</header>
		<p data-r="0 60 900 2000">Rows</p></main>`;

	it("reports a translucent bar with no blur, sticky or fixed", async () => {
		expect(await run("see-through-bar", bar("background-color:rgba(250, 250, 250, 0.72)"))).toEqual(
			["a sticky box covers 72% of what scrolls under it, with no blur"]
		);
		expect(
			await run("see-through-bar", bar("position:fixed;background-color:rgba(9, 9, 9, 0.5)"))
		).toHaveLength(1);
	});

	it("accepts an opaque bar, a blurred one, a clear one and one with no text", async () => {
		for (const html of [
			bar("background-color:rgb(250, 250, 250)"),
			bar("background-color:rgba(250, 250, 250, 0.72);backdrop-filter:blur(12px)"),
			bar("background-color:rgba(0, 0, 0, 0)"),
			bar("background-color:rgba(250, 250, 250, 0.72)", ""),
		])
			expect(await run("see-through-bar", html), html).toEqual([]);
	});

	it("accepts a pinned picture beside the text that scrolls", async () => {
		expect(
			await run(
				"see-through-bar",
				`<section><figure data-r="0 0 400 300" style="position:sticky;background-color:rgba(9, 9, 9, 0.1)">Step 1</figure>
				<p data-r="420 0 400 2000">Story</p></section>`
			)
		).toEqual([]);
	});
});
