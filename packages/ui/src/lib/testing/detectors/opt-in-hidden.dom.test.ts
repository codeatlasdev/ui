import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { detectOptIn } from "./opt-in.ts";
import { detectPage } from "./page.ts";

// happy-dom lays nothing out, computes neither `overflow` nor `position`, and has no hit test. Each element gets
// them from its attributes: `data-r="left top width height"`, `data-s="overflowY:hidden;position:fixed"` (computed
// style), `data-h="client scroll"` heights, `data-z` paint order. `elementsFromPoint` returns the boxes under the
// point, topmost first, and skips `pointer-events: none` the way a browser does, unless a stylesheet forces it.
afterEach(() => {
	mock.restore();
	document.head.replaceChildren();
	document.body.replaceChildren();
});

function page(html: string) {
	mock.restore();
	document.body.innerHTML = html;
	const attr = (e: Element) => e.getAttribute("data-s") ?? "";
	const own = (e: Element) =>
		Object.fromEntries(
			attr(e)
				.split(";")
				.filter(Boolean)
				.map((d) => d.split(":"))
		) as Record<string, string>;
	const real = window.getComputedStyle.bind(window);
	spyOn(window, "getComputedStyle").mockImplementation((e: Element, p?: string | null) => {
		const s = real(e, p);
		const set = own(e);
		return new Proxy(s, {
			get: (t, k) => {
				if (typeof k === "string" && k in set) return set[k];
				if (k === "visibility") return "visible";
				if (k === "opacity") return "1";
				const v = Reflect.get(t, k);
				return typeof v === "function" ? v.bind(t) : v;
			},
		});
	});
	const toRect = (spec: string) => {
		const [x, y, w, h] = spec.split(" ").map(Number);
		return new DOMRect(x, y, w, h);
	};
	const rect = (e: Element | null) => toRect(e?.getAttribute("data-r") ?? "0 0 0 0");
	// `data-l="rect|rect"`: the line boxes of an inline element that wraps; `data-r` is its bounding box.
	const lines = (e: Element) => e.getAttribute("data-l")?.split("|").map(toRect) ?? [rect(e)];
	spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
		return lines(this) as unknown as DOMRectList;
	});
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		return rect(this);
	});
	spyOn(Range.prototype, "getClientRects").mockImplementation(function (this: Range) {
		return lines(this.startContainer.parentElement as Element) as unknown as DOMRectList;
	});
	for (const e of document.querySelectorAll("[data-h]")) {
		const [client, scroll] = (e.getAttribute("data-h") as string).split(" ").map(Number);
		Object.defineProperty(e, "clientHeight", { get: () => client });
		Object.defineProperty(e, "scrollHeight", { get: () => scroll });
	}
	document.elementsFromPoint = (x: number, y: number) => {
		const forced = [...document.querySelectorAll("style")].some((s) =>
			s.textContent?.includes("pointer-events: auto !important")
		);
		return [...document.querySelectorAll("[data-r]")]
			.filter((e) => {
				const r = rect(e);
				return x >= r.left && x < r.right && y >= r.top && y < r.bottom;
			})
			.filter((e) => forced || own(e)["pointerEvents"] !== "none")
			.sort(
				(a, b) => Number(b.getAttribute("data-z") ?? 0) - Number(a.getAttribute("data-z") ?? 0)
			);
	};
}
const found = async (name: "unreachable-content" | "painted-over") =>
	(await detectOptIn(window, { only: [name] })).map((f) => f.message);

// #1872: a list with `overflow: hidden` shrunk to its scroll column: 100 rows of 50px, 8 on screen.
const rows = (from: number) =>
	Array.from(
		{ length: 3 },
		(_, i) => `<li data-r="0 ${(from + i) * 50} 300 50">Row ${from + i + 1}</li>`
	).join("");
const list = (s: string, h = "400 5000") =>
	`<div data-r="0 0 300 400" data-s="overflowY:auto" data-h="400 400"><ol id="l" data-r="0 0 300 400" data-s="${s}" data-h="${h}">${rows(0)}${rows(8)}</ol></div>`;

describe("unreachable-content (#1872)", () => {
	it("reports a list cut by overflow: hidden that no gesture scrolls", async () => {
		page(list("overflowY:hidden"));
		expect(await found("unreachable-content")).toEqual([
			'<ol> cuts 4600px of its content (overflow-y: hidden) and no gesture scrolls it: "Row 9" and 2 more out of reach',
		]);
	});

	it("passes the list once it grows (flex-shrink: 0) or scrolls", async () => {
		page(list("overflowY:hidden", "5000 5000"));
		expect(await found("unreachable-content")).toEqual([]);
		page(list("overflowY:auto"));
		expect(await found("unreachable-content")).toEqual([]);
	});

	it("passes a collapsed accordion and a clipped decoration (#3079)", async () => {
		page(list("overflowY:hidden", "0 5000"));
		expect(await found("unreachable-content")).toEqual([]);
		page(
			`<div data-r="0 0 300 200" data-s="overflowY:hidden" data-h="200 600"><i data-r="0 150 300 450"></i></div>`
		);
		expect(await found("unreachable-content")).toEqual([]);
	});

	it("passes a line clamp, a carousel and a cropped avatar", async () => {
		page(list("overflowY:hidden;webkitLineClamp:2"));
		expect(await found("unreachable-content")).toEqual([]);
		page(`<section aria-roledescription="carousel">${list("overflowY:hidden")}</section>`);
		expect(await found("unreachable-content")).toEqual([]);
		page(
			`<span data-r="0 0 40 40" data-s="overflowY:hidden" data-h="40 40"><img data-r="0 0 40 40" alt="Ana"></span>`
		);
		expect(await found("unreachable-content")).toEqual([]);
	});
});

// #1846: the labels of a bottom navigation under a decorative fixed band that takes no pointer events.
const nav = (band: string) =>
	`<main><nav data-r="0 600 390 64" data-s="position:fixed" data-z="1"><button data-r="0 600 78 64" data-z="2"><span data-r="10 640 58 16" data-z="3">Home</span></button><button data-r="78 600 78 64" data-z="2"><span data-r="88 640 58 16" data-z="3">Search</span></button></nav></main>${band}`;
const BAND = (s: string) =>
	`<div id="band" data-r="0 640 390 24" data-s="position:fixed;backgroundColor:rgb(250, 250, 250);${s}" data-z="9"></div>`;

describe("painted-over (#1846)", () => {
	it("reports the labels of a fixed bar under an opaque band without pointer events", async () => {
		page(nav(BAND("pointerEvents:none")));
		expect(await found("painted-over")).toEqual([
			'"Home" and 1 more labels of a fixed bar painted over by #band (pointer-events: none, so a hit test misses it)',
		]);
	});

	it("passes with no band, a band under the bar, or a see-through band", async () => {
		page(nav(""));
		expect(await found("painted-over")).toEqual([]);
		page(nav(BAND("pointerEvents:none").replace('data-z="9"', 'data-z="0"')));
		expect(await found("painted-over")).toEqual([]);
		page(nav(BAND("pointerEvents:none;backgroundColor:rgba(250, 250, 250, 0.4)")));
		expect(await found("painted-over")).toEqual([]);
	});

	it("leaves a band a hit test sees to focus-obscured", async () => {
		page(nav(BAND("")));
		expect(await found("painted-over")).toEqual([]);
	});
});

// #2803: a long name ran under the actions beside it in a phone card.
const card = (name: string, actions = "") =>
	`<main><div data-r="0 0 300 60"><span id="who" data-r="10 10 ${name} 20">Maximiliana Vasconcelos</span></div><div data-r="200 0 90 60" data-s="${actions}"><button data-r="200 8 90 32">Remove</button></div></main>`;

describe("painted-over: boxes of the flow drawn over each other (#2803)", () => {
	it("reports a name running under the button beside it", async () => {
		page(card("240"));
		const out = await found("painted-over");
		expect(out).toHaveLength(1);
		expect(out[0]).toContain("drawn over each other by 50x20px");
	});

	it("passes boxes that touch, a positioned badge and a clipped name", async () => {
		page(card("192"));
		expect(await found("painted-over")).toEqual([]);
		page(card("240", "position:absolute"));
		expect(await found("painted-over")).toEqual([]);
		page(
			card("240").replace('data-r="0 0 300 60"', 'data-r="0 0 190 60" data-s="overflowX:hidden"')
		);
		expect(await found("painted-over")).toEqual([]);
	});
});

// A link that wraps has a bounding box over both lines, where the next link starts.
const wrapped = (next: string) =>
	`<main><h2 data-r="0 0 300 80"><a href="/a" data-r="0 0 300 80" data-l="200 0 100 36|0 40 80 36">AI chat</a> <a href="/t" data-r="${next}">Tables</a></h2></main>`;

describe("painted-over: a link that wraps over two lines", () => {
	it("passes the link that follows it on its second line", async () => {
		page(wrapped("90 40 90 36"));
		expect(await found("painted-over")).toEqual([]);
	});

	it("reports a link drawn over one of its lines", async () => {
		page(wrapped("40 40 90 36"));
		const out = await found("painted-over");
		expect(out).toHaveLength(1);
		expect(out[0]).toContain("drawn over each other by 40x36px");
	});
});

describe("opt-in detectors are not detectPage's (#2126)", () => {
	const names = ["unreachable-content", "painted-over"] as const;
	it("detectPage neither runs nor takes them", async () => {
		page(list("overflowY:hidden") + nav(BAND("pointerEvents:none")));
		expect((await detectPage(window)).filter((f) => names.some((n) => n === f.detector))).toEqual(
			[]
		);
		for (const name of names)
			await expect(detectPage(window, { only: [name as never] })).rejects.toThrow(
				`unknown detector: ${name}`
			);
		const found = await detectOptIn(window, { only: names });
		expect(new Set(found.map((f) => f.detector))).toEqual(new Set(names));
	});

	it("detectOptIn rejects a detector of detectPage", async () => {
		await expect(detectOptIn(window, { only: ["target-size" as never] })).rejects.toThrow(
			"unknown detector: target-size"
		);
	});
});
