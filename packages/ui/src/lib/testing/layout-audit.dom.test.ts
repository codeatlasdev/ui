import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import {
	holdWindowSize,
	releaseWindowSize,
} from "../../../tests/_helpers/dom-layer/window-size.ts";
import { auditLayout } from "./layout-audit.ts";

/**
 * A 390×844 phone page of 1680 px with a fixed 80 px bar at the bottom (#1828). happy-dom lays nothing out, so each
 * element gets its page box here, shifted by the scroll position, and the hit test answers the bar over its band.
 */
const VH = 844;
const BAR = 80;
const PAGE = 1680;
let scrollY = 0;
// `mock.restore` does not undo `defineProperty`: a `scrollY` left at 0 failed a later file's scroll assertion.
const realScrollY = Object.getOwnPropertyDescriptor(window, "scrollY");

function layout(boxes: Map<Element, { top: number; h: number }>, bar: Element) {
	holdWindowSize(390, VH);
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
	Reflect.deleteProperty(document.documentElement, "scrollHeight");
	Reflect.deleteProperty(window, "scrollY");
	if (realScrollY) Object.defineProperty(window, "scrollY", realScrollY);
	releaseWindowSize();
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

/** Each element at its own box (x, y, w, h) in a 1280×800 window that does not scroll sideways. */
function boxes(map: Map<Element, [number, number, number, number]>) {
	holdWindowSize(1280, 800);
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		const b = map.get(this);
		return b ? new DOMRect(...b) : new DOMRect(0, 0, 0, 0);
	});
}
const byId = (id: string) => document.getElementById(id) as Element;

describe("auditLayout: outsideViewport and crushedPanels (#1828)", () => {
	it("names a control past the left edge, where no page scrolls", () => {
		// happy-dom computes a button as `inline` and lays out no line boxes: a browser makes it inline-block. happy-dom computes no `overflow`, so every ancestor clips: `main` gets a box that holds the button, as `overflow: visible` would in a browser.
		document.body.innerHTML = `<main id="main"><button id="in" style="opacity:1;display:inline-block">In</button><button id="out" style="opacity:1;display:inline-block">Out</button></main>`;
		boxes(
			new Map([
				[byId("main"), [-100, 0, 1400, 800]],
				[byId("in"), [16, 20, 120, 40]],
				[byId("out"), [-80, 20, 120, 40]],
			])
		);
		const found = auditLayout({ outsideViewport: true }).filter((i) => i.startsWith("outside"));
		expect(found).toEqual(["outside the viewport button«Out»: 80px past the left edge"]);
		expect(auditLayout({}).some((i) => i.startsWith("outside"))).toBe(false);
	});

	it("names a panel squeezed under the minimum beside another, not a stacked one or the nav", () => {
		document.body.innerHTML = `<main><section id="list" style="opacity:1"><p style="opacity:1">Rows</p></section><aside id="detail" style="opacity:1"><p style="opacity:1">Detail</p></aside><nav id="nav" style="opacity:1"><ul><li>A</li></ul></nav><section id="below" style="opacity:1"><p style="opacity:1">Below</p></section></main>`;
		boxes(
			new Map([
				[byId("list"), [0, 0, 1060, 600]],
				[byId("detail"), [1060, 0, 220, 600]],
				[byId("nav"), [0, 600, 200, 100]],
				[byId("below"), [0, 700, 240, 100]],
			])
		);
		expect(auditLayout({ crushedPanels: true }).filter((i) => i.startsWith("panel"))).toEqual([
			"panel crushed aside«Detail»: 220px wide beside section«Rows», under 280px",
		]);
		expect(auditLayout({ crushedPanels: 200 }).some((i) => i.startsWith("panel"))).toBe(false);
	});
});

// #2130: a Kanban card link reserves `padding-inline-end` for the "Move to" button laid over it. The padding of a
// link that holds elements and paints nothing is not content; a filled control's padding is, and text is.
describe("auditLayout: a control in a card link's reserved padding (#2130)", () => {
	const card = (linkStyle: string, titleRight = 0) => {
		document.body.innerHTML = `<main id="main"><div id="cardbox" style="opacity:1;position:relative"><a id="body" href="#c" style="opacity:1;display:block;padding:12px 56px 12px 12px;${linkStyle}"><span id="title" style="opacity:1;display:block">Renewal for Acme</span></a><button id="move" style="opacity:1;display:inline-block;position:absolute">Move</button></div></main>`;
		boxes(
			new Map([
				[byId("main"), [0, 0, 1280, 800]],
				[byId("cardbox"), [0, 0, 300, 64]],
				[byId("body"), [0, 0, 300, 64]],
				[byId("title"), [12, 12, 232 + titleRight, 40]],
				[byId("move"), [256, 4, 40, 40]],
			])
		);
		// happy-dom lays nothing out: give the title the width a browser would, so it counts as text.
		Object.defineProperty(byId("title"), "offsetWidth", { value: 232 + titleRight });
		return auditLayout({ scope: "main" }).filter((i) => i.startsWith("overlap"));
	};

	it("skips the button in an unpainted card link's padding", () => {
		expect(card("background:transparent;border:0")).toEqual([]);
	});

	it("reports it over a filled link, and over the card's text", () => {
		expect(card("background:red")).toEqual(["overlap a«Renewal for Acme» × button«Move»"]);
		expect(card("background:transparent;border:0", 30)).toEqual([
			"overlap span«Renewal for Acme» × button«Move»",
		]);
	});

	it("keeps the full box of a link that is a text leaf", () => {
		document.body.innerHTML = `<main id="main"><a id="t" href="#t" style="opacity:1;display:block;padding:0 56px 0 0;background:transparent">Read more</a><button id="m" style="opacity:1;display:inline-block">Go</button></main>`;
		boxes(
			new Map([
				[byId("main"), [0, 0, 1280, 800]],
				[byId("t"), [0, 0, 300, 40]],
				[byId("m"), [256, 0, 40, 40]],
			])
		);
		expect(auditLayout({ scope: "main" }).filter((i) => i.startsWith("overlap"))).toEqual([
			"overlap a«Read more» × button«Go»",
		]);
	});
});

describe("auditLayout: a floating control over a pannable canvas (#1867)", () => {
	it("skips a canvas node under its own panel, and still reports content under any other overlay", () => {
		document.body.innerHTML = `<main id="main"><div id="canvas" data-ca-canvas><div id="node"><button id="n" style="opacity:1;display:inline-block">Node</button></div><div id="panel" class="ca-canvas__panel"><button id="zoom" style="opacity:1;display:inline-block">Zoom in</button></div></div><button id="tb" style="opacity:1;display:inline-block">Tool</button><button id="s" style="opacity:1;display:inline-block">Static</button><div id="bar"><button id="cover" style="opacity:1;display:inline-block">Cover</button></div></main>`;
		const all: [string, [number, number, number, number]][] = [
			["main", [0, 0, 1280, 800]],
			["canvas", [0, 0, 1000, 600]],
			["node", [0, 0, 1000, 600]],
			["panel", [0, 0, 1000, 600]],
			["n", [900, 500, 80, 30]],
			["zoom", [910, 505, 60, 30]],
			["tb", [915, 510, 60, 30]],
			["bar", [0, 0, 1280, 800]],
			["s", [100, 700, 80, 30]],
			["cover", [110, 705, 60, 30]],
		];
		boxes(new Map(all.map(([id, b]) => [byId(id), b])));
		expect(auditLayout({}).filter((i) => i.startsWith("overlap"))).toEqual([
			"overlap button«Node» × button«Tool»",
			"overlap button«Zoom in» × button«Tool»",
			"overlap button«Static» × button«Cover»",
		]);
	});
});

describe("auditLayout composition: a declared blank surface (#1797)", () => {
	it("counts a data-ca-surface region as content, and an undeclared one as a band", () => {
		for (const [attr, bands] of [
			["", 1],
			[' data-ca-surface="editor"', 0],
		] as const) {
			// `opacity: 1` as a browser computes it (happy-dom leaves it empty, read as transparent).
			document.body.innerHTML = `<main id="main"><button id="a" style="opacity:1">Tabs</button><div id="ed" style="opacity:1"${attr}></div><button id="b" style="opacity:1">Status</button></main>`;
			boxes(
				new Map<Element, [number, number, number, number]>([
					[byId("main"), [0, 0, 1280, 800]],
					[byId("a"), [0, 0, 1280, 24]],
					[byId("ed"), [0, 24, 1280, 752]],
					[byId("b"), [0, 776, 1280, 24]],
				])
			);
			expect(
				auditLayout({ composition: true }).filter((i) => i.startsWith("empty band"))
			).toHaveLength(bands);
		}
	});
});

describe("auditLayout: line boxes of wrapped text", () => {
	// Text at a tight line height paints 85px boxes on lines 77px apart.
	const overlaps = (secondTop: number) => {
		const link = (id: string) =>
			`<a id="${id}" style="opacity:1;display:inline;line-height:76.8px;background-color:transparent">${id}</a>`;
		document.body.innerHTML = `<main>${link("Tables")}${link("forms")}</main>`;
		const top = new Map([
			["Tables", 100],
			["forms", secondTop],
		]);
		spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
			return this.tagName === "MAIN"
				? new DOMRect(0, 0, 390, 844)
				: new DOMRect(20, top.get(this.id) ?? 0, 160, 85);
		});
		spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
			return [this.getBoundingClientRect()] as unknown as DOMRectList;
		});
		return auditLayout({ scope: "main" }).filter((i) => i.startsWith("overlap"));
	};

	it("passes two lines that only share their leading", () => {
		expect(overlaps(177)).toEqual([]);
	});

	it("still reports a line drawn over another", () => {
		expect(overlaps(140)).toEqual(["overlap a«Tables» × a«forms»"]);
	});
});
