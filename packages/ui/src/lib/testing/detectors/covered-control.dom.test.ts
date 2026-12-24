import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { layoutFromDataRect } from "../../../../tests/_helpers/data-rect.ts";
import { detect } from "../detectors.ts";

afterAll(layoutFromDataRect());
const real = document.elementFromPoint;
afterEach(() => {
	document.elementFromPoint = real;
	document.body.replaceChildren();
});

/** The later box in the markup paints over, as in a page with no z-index. */
function page(html: string) {
	document.body.innerHTML = html;
	document.elementFromPoint = (x, y) =>
		[...document.querySelectorAll("[data-r]")].reverse().find((e) => {
			const r = e.getBoundingClientRect();
			return x >= r.left && x < r.right && y >= r.top && y < r.bottom;
		}) ?? null;
}
const run = async () => (await detect(window, { only: ["covered-control"] })).map((f) => f.message);

const send = `<button data-r="330 600 44 44" aria-label="Send"></button>`;

// #2613: a floating button over the send button cannot be pressed past.
describe("covered-control", () => {
	it("reports a button under a fixed element", async () => {
		page(`${send}<div id="fab" data-r="320 590 56 56" style="position:fixed"></div>`);
		expect(await run()).toEqual([
			'"Send" button is under #fab: dock it with the shell inset (`--ca-float-bottom`)',
		]);
	});

	it("is silent on a clear button, its own icon, a modal and a button a scroll frees", async () => {
		page(`${send}<div data-r="0 0 40 40" style="position:fixed"></div>`);
		expect(await run()).toEqual([]);
		page(
			`<button data-r="330 600 44 44" aria-label="Send"><svg data-r="340 610 24 24"></svg></button>`
		);
		expect(await run()).toEqual([]);
		page(
			`${send}<div role="dialog" aria-modal="true" data-r="0 0 390 844" style="position:fixed"></div>`
		);
		expect(await run()).toEqual([]);
		page(
			`<main style="overflow-y:auto">${send}</main><nav data-r="0 590 390 80" style="position:fixed"></nav>`
		);
		const main = document.querySelector("main") as HTMLElement;
		Object.defineProperty(main, "clientHeight", { value: 600 });
		Object.defineProperty(main, "scrollHeight", { value: 2000 });
		expect(await run()).toEqual([]);
	});
});

describe("truncated-with-room on a placeholder", () => {
	it("reports a placeholder that needs more lines than the field has", async () => {
		const proto = HTMLCanvasElement.prototype;
		const ctx = proto.getContext;
		proto.getContext = (() => ({ measureText: (s: string) => ({ width: s.length * 8 }) })) as never;
		try {
			const field = (text: string, style = "") =>
				`<div data-r="0 0 390 60"><textarea data-r="0 0 200 40" style="line-height:20px;${style}" placeholder="${text}"></textarea></div>`;
			page(field("x".repeat(80)));
			const area = document.querySelector("textarea") as HTMLTextAreaElement;
			Object.defineProperty(area, "clientWidth", { value: 200 });
			Object.defineProperty(area, "clientHeight", { value: 40 });
			const found = async () =>
				(await detect(window, { only: ["truncated-with-room"] })).map((f) => f.message);
			expect(await found()).toEqual(["the placeholder needs 4 lines and the field has 2"]);
			area.style.whiteSpace = "nowrap";
			expect(await found()).toEqual([]);
		} finally {
			proto.getContext = ctx;
		}
	});
});
