import { afterEach, describe, expect, it } from "bun:test";
import { detect } from "./detectors.ts";

// The class-token heuristics of the detectors, on happy-dom: it has no layout, so each element gets its box from a
// `data-r="x y w h"` attribute; everything else (computed display, borders, text) is the real DOM.
const realRect = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function (this: Element) {
	const [x = 0, y = 0, w = 0, h = 0] = (this.getAttribute("data-r") ?? "").split(" ").map(Number);
	return {
		x,
		y,
		width: w,
		height: h,
		top: y,
		left: x,
		right: x + w,
		bottom: y + h,
		toJSON() {},
	} as DOMRect;
};
afterEach(() => {
	document.body.replaceChildren();
});
process.on("exit", () => {
	Element.prototype.getBoundingClientRect = realRect;
});

const page = (html: string) => {
	document.body.innerHTML = html;
	return document.body;
};
const run = (detector: string) =>
	detect(window, { only: [detector] }).then((f) => f.map((x) => x.message));

describe("repeated-empty", () => {
	// #1905: the parts of one EmptyState (title, description, actions) are not three empty states.
	it("ignores the parts of a single empty state", async () => {
		page(`
			<div style="display:grid" data-r="0 0 600 400">
				<div class="ca-empty" style="display:flex;flex-direction:column" data-r="100 100 400 200">
					<h2 class="ca-empty__title" data-r="100 100 400 30">No servers left</h2>
					<p class="ca-empty__description" data-r="100 140 400 20">Nothing here yet.</p>
					<div class="ca-empty__actions" data-r="100 170 400 40"><button data-r="100 170 80 40">Back</button></div>
				</div>
			</div>`);
		expect(await run("repeated-empty")).toEqual([]);
	});

	it("still reports two empty states side by side", async () => {
		page(`
			<div style="display:grid" data-r="0 0 600 200">
				<div class="ca-empty" data-r="0 0 290 100"><h2 class="ca-empty__title" data-r="0 0 290 30">No orders</h2></div>
				<div class="ca-empty" data-r="310 0 290 100"><h2 class="ca-empty__title" data-r="310 0 290 30">No invoices</h2></div>
			</div>`);
		const found = await run("repeated-empty");
		expect(found).toHaveLength(1);
		expect(found[0]).toStartWith("2 of the 2 items in");
	});

	// #2669: "None yet" beside its label is the value of a row, not a block that says there is nothing.
	it("ignores the values of label and value rows", async () => {
		const row = (y: number, label: string, value: string) =>
			`<li style="display:flex" data-r="0 ${y} 400 40"><b data-r="0 ${y} 120 40">${label}</b><span data-r="280 ${y} 120 40">${value}</span></li>`;
		page(
			`<ul data-r="0 0 400 120">${row(0, "Phones", "None yet")}${row(40, "Automations", "No automations yet")}${row(80, "Telegram", "Connected")}</ul>`
		);
		expect(await run("repeated-empty")).toEqual([]);
	});

	it("ignores rows that say there is nothing beside the control that adds it", async () => {
		const row = (y: number, what: string) =>
			`<li style="display:flex" data-r="0 ${y} 400 40"><span data-r="0 ${y} 200 40">No ${what} yet</span><button data-r="320 ${y} 80 40">Add</button></li>`;
		page(`<ul data-r="0 0 400 80">${row(0, "phones")}${row(40, "automations")}</ul>`);
		expect(await run("repeated-empty")).toEqual([]);
	});

	it("still reports cards whose message stands under a title and over a button", async () => {
		const card = (x: number, what: string) =>
			`<section style="background-color:rgb(255, 255, 255)" data-r="${x} 0 290 160"><p data-r="${x} 0 290 30">${what}</p><p data-r="${x} 40 290 30">No ${what} yet</p><button data-r="${x} 90 100 40">Create</button></section>`;
		page(
			`<div style="display:grid" data-r="0 0 600 160">${card(0, "orders")}${card(310, "invoices")}</div>`
		);
		expect(await run("repeated-empty")).toHaveLength(1);
	});
});

describe("status-as-action", () => {
	const PAINT = "border:1px solid #888";

	// #1868: a panel whose class carries the token "pill" is not a status.
	it("ignores a tall panel that holds controls", async () => {
		page(`
			<div data-r="0 0 400 900">
				<div class="pill-popover" style="${PAINT};line-height:20px" data-r="0 0 300 820">
					<p data-r="0 0 300 20">Details</p>
					<button style="${PAINT}" data-r="0 40 80 32">Close</button>
				</div>
				<button style="${PAINT}" data-r="310 0 80 32">Open</button>
			</div>`);
		expect(await run("status-as-action")).toEqual([]);
	});

	it("still reports a chip as tall as the button beside it", async () => {
		page(`
			<div data-r="0 0 400 40">
				<span class="status-chip" style="${PAINT};line-height:20px" data-r="0 0 80 32">Paid</span>
				<button style="${PAINT}" data-r="88 0 80 32">Refund</button>
			</div>`);
		const found = await run("status-as-action");
		expect(found).toHaveLength(1);
		expect(found[0]).toContain('the status "Paid" is 32px tall');
	});
});
