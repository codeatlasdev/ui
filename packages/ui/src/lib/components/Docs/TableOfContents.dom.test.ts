import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { tick } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import TableOfContents from "./TableOfContents.svelte";

// #2285. happy-dom lays nothing out: each heading gets its place in a 3200 px page, and the observer below reports
// like the browser's, only when a heading enters or leaves the box that `rootMargin` describes.
const VIEW = 1000;
const PLACES = { intro: 600, setup: 1400, usage: 2200 };
const headings = Object.keys(PLACES).map((id) => ({ id, text: id, depth: 2 as const }));
const native = globalThis.IntersectionObserver;
let scrolled = 0;
let observers: FakeObserver[] = [];

class FakeObserver {
	#in = new Map<Element, boolean>();
	#edges: number[];
	constructor(
		private cb: (
			entries: { target: Element; isIntersecting: boolean; rootBounds: { bottom: number } }[]
		) => void,
		o: { rootMargin: string }
	) {
		const [top, , bottom] = o.rootMargin.split(" ").map((m) => {
			const n = Number.parseFloat(m);
			return m.endsWith("%") ? (n / 100) * VIEW : n;
		});
		this.#edges = [-top, VIEW + bottom];
		observers.push(this);
	}
	observe(el: Element) {
		this.#in.set(el, false);
	}
	disconnect() {
		this.#in.clear();
	}
	check() {
		const changed = [...this.#in].flatMap(([target, was]) => {
			const { top } = target.getBoundingClientRect();
			const isIntersecting = top >= this.#edges[0] && top <= this.#edges[1];
			this.#in.set(target, isIntersecting);
			return was === isIntersecting
				? []
				: [{ target, isIntersecting, rootBounds: { bottom: this.#edges[1] } }];
		});
		if (changed.length) this.cb(changed);
	}
}

beforeEach(() => {
	scrolled = 0;
	observers = [];
	globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver;
	for (const [id, y] of Object.entries(PLACES)) {
		const h = document.createElement("h2");
		h.id = id;
		h.className = "placed";
		h.getBoundingClientRect = () => new DOMRect(0, y - scrolled, 100, 0);
		document.body.append(h);
	}
});
afterEach(() => {
	globalThis.IntersectionObserver = native;
	for (const h of document.querySelectorAll("h2.placed")) h.remove();
});

async function scrollTo(y: number) {
	scrolled = y;
	for (const o of observers) o.check();
	await tick();
}

describe("TableOfContents: the current section (#2285)", () => {
	const open = async () => {
		const { container } = render(TableOfContents, { headings });
		await scrollTo(0);
		return {
			container,
			current: () => container.querySelector("[aria-current='location']")?.textContent,
		};
	};

	it("follows the reader down, and is the first one before any heading", async () => {
		const { container, current } = await open();
		expect(current()).toBe("intro");
		await scrollTo(1300);
		expect(current()).toBe("setup");
		await scrollTo(2100);
		expect(current()).toBe("usage");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("goes back with a scroll up, before the heading above returns", async () => {
		const { current } = await open();
		await scrollTo(1300);
		await scrollTo(2100);
		await scrollTo(1900);
		expect(current()).toBe("setup");
	});

	it("is right after a jump that passes every heading", async () => {
		const { current } = await open();
		await scrollTo(2190);
		expect(current()).toBe("usage");
		await scrollTo(0);
		expect(current()).toBe("intro");
	});

	it("shows the same section in the closed bar of a phone", async () => {
		const { container } = render(TableOfContents, { headings, variant: "inline" });
		await scrollTo(0);
		await scrollTo(2100);
		await scrollTo(0);
		expect(container.querySelector("summary")?.textContent).toContain("intro");
	});
});

describe("the inline index at 200% text", () => {
	let remove: () => void;
	beforeAll(() => {
		remove = applySheet(new URL("./TableOfContents.svelte", import.meta.url));
	});
	afterAll(() => remove());

	it("gives the current section a line of its own instead of cutting it", () => {
		const { container } = render(TableOfContents, { headings, variant: "inline" });
		const summary = container.querySelector("summary")!;
		const current = container.querySelector(".ca-toc__current")!;
		expect(getComputedStyle(summary).flexWrap).toBe("wrap");
		// A basis in `em` grows with the text: when the label leaves less than that, the section wraps.
		expect(getComputedStyle(current).flexBasis).toBe("8em");
	});
});
