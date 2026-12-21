import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { detectPage } from "./page.ts";

// #1870: a virtual list gives its rows their new height a few frames after the root font size changes (a
// ResizeObserver, then a frame of its own). `detectPage` measures text-zoom once the layout has stopped moving.
// happy-dom lays nothing out: the two rows below overlap until the zoomed layout has settled, `staleFrames`
// animation frames after the zoom (a frame for the observer, then the list's own; the frames are counted, since
// happy-dom runs them as fast as it can).
afterEach(() => {
	mock.restore();
	document.documentElement.style.removeProperty("font-size");
	document.body.replaceChildren();
});

function rows(staleFrames: number) {
	document.body.innerHTML = `<main>${["a", "b"].map((id) => `<button id="${id}" style="opacity:1;display:block">Row ${id}</button>`).join("")}</main>`;
	const [a, b] = ["a", "b"].map((id) => document.getElementById(id) as Element);
	let frame = 0;
	const raf = window.requestAnimationFrame.bind(window);
	spyOn(window, "requestAnimationFrame").mockImplementation((cb) =>
		raf((t) => {
			frame++;
			cb(t);
		})
	);
	let settledAt = -1;
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		const zoomed = document.documentElement.style.getPropertyValue("font-size") !== "";
		if (!zoomed) settledAt = -1;
		else if (settledAt < 0) settledAt = frame + staleFrames;
		const stale = zoomed && frame < settledAt;
		if (this === a) return new DOMRect(16, 100, 200, 44);
		if (this === b) return new DOMRect(16, stale ? 120 : 160, 200, 44);
		return new DOMRect(0, 0, 1000, 2000);
	});
}

describe("detectPage text-zoom (#1870)", () => {
	it("reports no overlap that is gone once the layout has settled", async () => {
		rows(2);
		const found = await detectPage(window, { only: ["text-zoom"] });
		expect(found.map((f) => f.message)).toEqual([]);
	});

	it("still reports an overlap the settled layout keeps", async () => {
		rows(Number.POSITIVE_INFINITY);
		const found = await detectPage(window, { only: ["text-zoom"] });
		expect(found.map((f) => f.message)).toEqual([
			"text overlap button«Row a» × button«Row b» (root font size x2)",
		]);
	});
});
