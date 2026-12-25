import { afterAll, afterEach, beforeEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import {
	holdWindowSize,
	releaseWindowSize,
} from "../../../../tests/_helpers/dom-layer/window-size.ts";
import { detectCraft } from "./craft.ts";

const layout = layoutFromDataRect();
// A label takes the lines its `data-lines` says, 24px each.
const oneRect = Range.prototype.getClientRects;
Range.prototype.getClientRects = function (this: Range) {
	const lines = Number(this.startContainer.parentElement?.dataset.lines ?? 1);
	const [first] = oneRect.call(this) as unknown as DOMRect[];
	return Array.from(
		{ length: lines },
		(_, i) => new DOMRect(first.x, first.y + i * 24, first.width, 20)
	) as unknown as DOMRectList;
};
afterAll(() => {
	Range.prototype.getClientRects = oneRect;
	layout();
});
beforeEach(() => holdWindowSize(360));
afterEach(() => {
	releaseWindowSize();
	document.documentElement.removeAttribute("style");
	document.body.replaceChildren();
});

const run = async (html: string) => {
	document.body.innerHTML = html;
	return (await detectCraft(window, { only: ["button-fit"] })).map((f) => [f.severity, f.message]);
};
const FILL = "background: rgb(0, 0, 0); font-size: 16px";
/** A link drawn as a button, at `rect`, whose label takes `lines` lines. */
const cta = (rect: string, lines = 1, attrs = "", label = "Start free for 14 days") =>
	`<a href="/sign-up" style="${FILL}" data-r="${rect}" ${attrs}><span style="font-size: 16px" data-r="${rect}" data-lines="${lines}">${label}</span></a>`;
const inside = "20 500 320 60";
const past = "165 12 203 44";

describe("button-fit (#3056)", () => {
	it("reports a button cut by the window edge when the page clips it", async () => {
		expect(
			await run(`<header style="overflow-x: clip" data-r="0 0 360 68">${cta(past)}</header>`)
		).toEqual([
			[
				"error",
				'"Start free for 14 days" runs 8px past the window: shorten it on a phone or let the row shrink',
			],
		]);
	});

	it("reports a label broken into two lines", async () => {
		expect(await run(cta(inside, 2))).toEqual([
			[
				"error",
				'"Start free for 14 days" breaks into 2 lines: shorten it, or shrink its padding and font size with the width',
			],
		]);
		expect(
			await run(`<button style="${FILL}" data-r="${inside}" data-lines="2">Save changes</button>`)
		).toHaveLength(1);
	});

	it("passes a button inside the window with its label on one line, and a wide screen", async () => {
		expect(await run(cta(inside))).toEqual([]);
		holdWindowSize(768);
		expect(await run(cta(inside, 2))).toEqual([]);
	});

	for (const [what, html] of [
		["a button in a sideways scroller", `<div style="overflow-x: auto">${cta(past)}</div>`],
		["a slide of a moved track", `<div style="transform: translateX(-20px)">${cta(past)}</div>`],
		["a button of an off-screen panel", cta("360 12 203 44")],
		["a decorative copy", `<div aria-hidden="true">${cta(past)}</div>`],
		["a question that opens an answer", cta(inside, 2, 'aria-expanded="false"')],
		["an option", cta(inside, 2, 'role="option"')],
		["a sentence", cta(inside, 2, "", "Tell me when a new report of this team is ready")],
		[
			"a card with a title and a text",
			`<button style="${FILL}" data-r="${inside}"><b data-r="${inside}" data-lines="2">Team plan</b><i data-r="${inside}">For ten people</i></button>`,
		],
		[
			"a link in a text",
			`<a href="/x" data-r="${inside}" data-lines="2">Read how the trial works</a>`,
		],
	])
		it(`leaves ${what} alone`, async () => {
			expect(await run(html)).toEqual([]);
		});

	it("lets a label wrap when the person asked for large text", async () => {
		document.documentElement.style.fontSize = "32px";
		expect(await run(cta(inside, 2))).toEqual([]);
	});
});
