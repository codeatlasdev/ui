import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import { frame } from "../../../../tests/_helpers/dom-layer/exit.ts";
import { checkA11y, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./VirtualList.test.svelte";

/** A row as a browser lays it out at a 15 px root: a height a ResizeObserver rounds to 0.01 px (#1833). */
const ROW = 101.4375;
const STORED = Math.round(ROW * 100) / 100;

/** A ResizeObserver the test drives: `deliver()` reports every observed element at its laid-out height. */
let observers: { cb: ResizeObserverCallback; els: Set<Element> }[] = [];
const Native = globalThis.ResizeObserver;
beforeEach(() => {
	observers = [];
	globalThis.ResizeObserver = class {
		#o = { cb: (() => {}) as ResizeObserverCallback, els: new Set<Element>() };
		constructor(cb: ResizeObserverCallback) {
			this.#o.cb = cb;
			observers.push(this.#o);
		}
		observe(el: Element) {
			this.#o.els.add(el);
		}
		unobserve(el: Element) {
			this.#o.els.delete(el);
		}
		disconnect() {
			this.#o.els.clear();
		}
	} as unknown as typeof ResizeObserver;
	// Every row has the same laid-out box, and so does `getBoundingClientRect` (no transform).
	spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
		new DOMRect(0, 0, 300, ROW)
	);
});
afterEach(() => {
	globalThis.ResizeObserver = Native;
	mock.restore();
});

function deliver() {
	for (const o of observers) {
		const entries = [...o.els].map(
			(target) =>
				({
					target,
					borderBoxSize: [{ blockSize: ROW, inlineSize: 300 }],
				}) as unknown as ResizeObserverEntry
		);
		if (entries.length) o.cb(entries, {} as ResizeObserver);
	}
}

describe("VirtualList row measuring (#1833)", () => {
	it("a row that mounts at the height it already has causes no re-layout", async () => {
		const known = new Map(Array.from({ length: 30 }, (_, i) => [i, STORED] as const));
		const onsizes = mock();
		const { container } = render(Harness, { initialSizes: known, onsizes });
		await until(() => container.querySelector("li"));
		deliver();
		await frame();
		await frame();
		// Every height is the one the list already had: nothing moved, nothing to report.
		expect(onsizes).not.toHaveBeenCalled();
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
