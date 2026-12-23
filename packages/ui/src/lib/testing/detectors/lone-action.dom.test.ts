import { afterAll, afterEach, beforeEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import {
	holdWindowSize,
	releaseWindowSize,
} from "../../../../tests/_helpers/dom-layer/window-size.ts";
import { detectCraft } from "./craft.ts";

afterAll(layoutFromDataRect());
beforeEach(() => holdWindowSize(390));
afterEach(() => {
	releaseWindowSize();
	document.body.replaceChildren();
});

const bar = `<header style="position: sticky" data-r="0 0 390 56"><h1 data-r="16 16 100 24">Deals</h1></header>`;
const button = (label = "Export", at = "290 72 84 36", attrs = "") =>
	`<button ${attrs} data-r="${at}">${label}</button>`;
const list = `<p data-r="16 140 358 20">Acme renewal</p>`;
const run = async (main: string, top = bar) => {
	document.body.innerHTML = `${top}<main data-r="0 56 390 900" style="padding: 0 16px">${main}</main>`;
	return (await detectCraft(window, { only: ["lone-action"] })).map((f) => [f.severity, f.message]);
};

describe("lone-action (#2416)", () => {
	it("reports one small button alone in the first row under the bar", async () => {
		expect(await run(`<div data-r="16 72 358 36">${button()}</div>${list}`)).toEqual([
			[
				"warn",
				'"Export" stands alone in a row of 84px under the bar: make it an icon button in the bar',
			],
		]);
	});

	it("needs a sticky or fixed bar with a title, and a phone", async () => {
		expect(await run(button() + list, "")).toEqual([]);
		expect(await run(button() + list, bar.replace("position: sticky", ""))).toEqual([]);
		expect(await run(button() + list, bar.replace("Deals", ""))).toEqual([]);
		holdWindowSize(768);
		expect(await run(button() + list)).toEqual([]);
	});

	for (const [what, main] of [
		["a title above it", `<h2 data-r="16 64 100 20">Deals</h2>${button("Export", "290 96 84 36")}`],
		["a title beside it", `<h2 data-r="16 78 100 20">Deals</h2>${button()}`],
		["a second button", button() + button("Import", "190 72 84 36")],
		["an image beside it", `<img alt="" data-r="16 72 36 36">${button()}`],
		["a full-width button", button("Export", "16 72 358 36")],
		["an icon button", button(`<svg data-r="300 80 16 16"></svg>`, "338 72 36 36")],
		["a back link", `<a href="/" data-r="16 72 60 36">Deals</a>`],
		["a back button", button("Voltar", "16 72 84 36")],
		["a centred empty state", button("New deal", "145 400 100 36")],
		["a filter toggle", button("Open", "16 72 84 36", 'aria-pressed="false"')],
		["a select", button("Status", "16 72 120 36", 'aria-haspopup="listbox"')],
		["tabs", `<div role="tablist">${button("All", "16 72 60 36", 'role="tab"')}</div>`],
		["a loading page", `${button()}<div aria-busy="true"></div>`],
	])
		it(`leaves ${what} alone`, async () => {
			expect(await run(main + list)).toEqual([]);
		});

	it("says nothing when nothing follows the button", async () => {
		expect(await run(button())).toEqual([]);
	});
});
