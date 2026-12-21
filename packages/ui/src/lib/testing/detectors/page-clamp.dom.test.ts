import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { detectPage } from "./page.ts";

// #1847: a `-webkit-line-clamp` box that hides text at root font size x2 is cut like any other box, unless the rest
// of the text can still be read (a `title` or `aria-label` with it, or the "Show more" of `ClampedText`). happy-dom
// computes neither `overflow` nor the clamp and lays nothing out: the clamped paragraph gets them here, and its
// content outgrows its 40px box only once the root font size is zoomed.
afterEach(() => {
	mock.restore();
	document.documentElement.style.removeProperty("font-size");
	document.body.replaceChildren();
});

const TEXT = "A long preview of a message that the clamp shows on two lines only";

function clamp(html: string) {
	mock.restore();
	document.body.innerHTML = `<main>${html}</main>`;
	const el = document.getElementById("c") as HTMLElement;
	const zoomed = () => document.documentElement.style.getPropertyValue("font-size") !== "";
	Object.defineProperty(el, "scrollHeight", { get: () => (zoomed() ? 96 : 40) });
	Object.defineProperty(el, "clientHeight", { get: () => 40 });
	const real = window.getComputedStyle.bind(window);
	spyOn(window, "getComputedStyle").mockImplementation((e: Element, p?: string | null) => {
		const s = real(e, p);
		if (e !== el) return s;
		const own: Record<string, string> = { overflowY: "hidden", webkitLineClamp: "2" };
		return new Proxy(s, {
			get: (t, k) => {
				if (typeof k === "string" && k in own) return own[k];
				const v = Reflect.get(t, k);
				return typeof v === "function" ? v.bind(t) : v;
			},
		});
	});
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		return this === el ? new DOMRect(16, 100, 300, 40) : new DOMRect(0, 0, 1000, 2000);
	});
}
const cuts = async () =>
	(await detectPage(window, { only: ["text-zoom"] }))
		.map((f) => f.message)
		.filter((m) => m.includes(" is cut"));

describe("text-zoom and a line clamp (#1847)", () => {
	it("reports a clamp that hides text at x2 with no way to read the rest", async () => {
		clamp(`<p id="c" style="opacity:1;display:block">${TEXT}</p>`);
		expect(await cuts()).toEqual([expect.stringMatching(/is cut: clamped .*root font size x2/)]);
	});

	it("passes a clamp whose full text is its title or label", async () => {
		clamp(`<p id="c" title="${TEXT}" style="opacity:1;display:block">${TEXT}</p>`);
		expect(await cuts()).toEqual([]);
		clamp(
			`<a href="/m/1" aria-label="${TEXT}"><p id="c" style="opacity:1;display:block">${TEXT}</p></a>`
		);
		expect(await cuts()).toEqual([]);
	});

	it("passes the clamp of ClampedText, which has its Show more", async () => {
		clamp(
			`<div class="ca-clamped-text"><p id="c" class="ca-clamped-text__content" style="opacity:1;display:block">${TEXT}</p><button class="ca-clamped-text__toggle">Show more</button></div>`
		);
		expect(await cuts()).toEqual([]);
	});
});

// #1848: in WebKit the characters a clamp hides are laid on the visible rows, so a two-line preview of a long message
// reads as lines of 85 characters. A clamped preview is not running text: line-length does not measure it.
function preview(clamped: boolean) {
	mock.restore();
	document.body.innerHTML = `<main><p id="m" style="opacity:1;display:block">${"word ".repeat(34)}</p></main>`;
	const el = document.getElementById("m") as HTMLElement;
	const real = window.getComputedStyle.bind(window);
	spyOn(window, "getComputedStyle").mockImplementation((e: Element, p?: string | null) => {
		const s = real(e, p);
		if (e !== el || !clamped) return s;
		return new Proxy(s, {
			get: (t, k) => {
				if (k === "webkitLineClamp") return "2";
				const v = Reflect.get(t, k);
				return typeof v === "function" ? v.bind(t) : v;
			},
		});
	});
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		return this === el ? new DOMRect(16, 100, 600, 40) : new DOMRect(0, 0, 1000, 2000);
	});
	spyOn(Range.prototype, "getClientRects").mockImplementation(function (this: Range) {
		const i = this.startOffset;
		return [new DOMRect(16 + (i % 85) * 7, i < 85 ? 100 : 120, 7, 16)] as unknown as DOMRectList;
	});
}
const lineErrors = async () =>
	(await detectPage(window, { only: ["line-length"] }))
		.map((f) => f.message)
		.filter((m) => m.includes("characters"));

describe("line-length and a line clamp (#1848)", () => {
	it("does not measure a clamped preview, and still measures the same text unclamped", async () => {
		preview(true);
		expect(await lineErrors()).toEqual([]);
		preview(false);
		expect(await lineErrors()).toEqual([expect.stringContaining("holds 85 characters")]);
	});
});
