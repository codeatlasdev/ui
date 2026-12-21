import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { auditLayout } from "./layout-audit.ts";

/**
 * A 390×844 phone page of 1680 px with a fixed 80 px bar at the bottom (#1828). happy-dom lays nothing out, so each
 * element gets its page box here, shifted by the scroll position, and the hit test answers the bar over its band.
 */
const VH = 844;
const BAR = 80;
const PAGE = 1680;
let scrollY = 0;

function layout(boxes: Map<Element, { top: number; h: number }>, bar: Element) {
	Object.defineProperty(window, "innerHeight", { value: VH, configurable: true });
	Object.defineProperty(window, "innerWidth", { value: 390, configurable: true });
	Object.defineProperty(document.documentElement, "scrollHeight", {
		value: PAGE,
		configurable: true,
	});
	Object.defineProperty(window, "scrollY", { get: () => scrollY, configurable: true });
	spyOn(window, "scrollTo").mockImplementation(((_x: number, y: number) => {
		scrollY = Math.min(Math.max(0, y), PAGE - VH);
	}) as typeof window.scrollTo);
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		if (this === bar) return new DOMRect(0, VH - BAR, 390, BAR);
		const b = boxes.get(this);
		return b ? new DOMRect(16, b.top - scrollY, 200, b.h) : new DOMRect(0, 0, 0, 0);
	});
	document.elementFromPoint = (_x: number, y: number) => {
		if (y >= VH - BAR) return bar;
		for (const [el, b] of boxes) if (y >= b.top - scrollY && y <= b.top - scrollY + b.h) return el;
		return document.body;
	};
}

afterEach(() => {
	mock.restore();
	scrollY = 0;
	document.body.replaceChildren();
});

describe("auditLayout: rows skipped by content-visibility (#1863)", () => {
	it("pairs no row the browser skipped, and still pairs rows it rendered", () => {
		document.body.innerHTML = `<main>${["a", "b", "c", "d"].map((id) => `<button id="${id}" style="opacity:1;display:block">Row ${id}</button>`).join("")}</main>`;
		const [a, b, c, d] = ["a", "b", "c", "d"].map((id) => document.getElementById(id) as Element);
		// a and b render and overlap; c and d are off-screen rows: the browser skipped them, and their placeholder
		// boxes (contain-intrinsic-size) overlap too, but nothing is painted there. `main` gets the page's box: happy-dom
		// computes no `overflow`, which the audit reads as a clipping ancestor.
		layout(
			new Map([
				[document.querySelector("main") as Element, { top: 0, h: PAGE }],
				[a, { top: 100, h: 44 }],
				[b, { top: 120, h: 44 }],
				[c, { top: 900, h: 44 }],
				[d, { top: 920, h: 44 }],
			]),
			document.createElement("nav")
		);
		const skipped = new Set([c, d]);
		spyOn(Element.prototype, "checkVisibility").mockImplementation(function (
			this: Element,
			o?: CheckVisibilityOptions
		) {
			return !(o?.contentVisibilityAuto && skipped.has(this));
		});
		const overlaps = auditLayout({ scope: "main" }).filter((i) => i.startsWith("overlap"));
		expect(overlaps).toEqual(["overlap button«Row a» × button«Row b»"]);
	});
});

describe("auditLayout composition: covered (#1828)", () => {
	it("reports only a control the bar covers wherever the scroll shows it", () => {
		// `opacity: 1` as a browser computes it: happy-dom leaves it empty, which the audit reads as transparent.
		document.body.innerHTML = `<main><button id="mid" style="opacity:1">Mid</button><button id="last" style="opacity:1">Last</button></main><nav style="position:fixed">Bar</nav>`;
		const mid = document.getElementById("mid") as Element;
		const last = document.getElementById("last") as Element;
		// `mid` sits under the bar at scroll 0 and above the viewport at the end: free in between. `last` ends the
		// page with no room below it, so the bar covers it at the end, the only place it is in view.
		layout(
			new Map([
				[mid, { top: 780, h: 40 }],
				[last, { top: PAGE - 50, h: 40 }],
			]),
			document.querySelector("nav") as Element
		);
		const covered = auditLayout({ composition: true, scope: "main" }).filter((i) =>
			i.startsWith("covered")
		);
		expect(covered).toEqual(["covered button«Last»: under a fixed bar or the unsafe area"]);
		expect(scrollY).toBe(0);
	});
});
