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

describe("VirtualList prepend with separators (#1833)", () => {
	const SEP = 24;
	const day = (from: number, n: number, d: string) =>
		Array.from({ length: n }, (_, i) => ({ id: from + i, text: `Message ${from + i}`, day: d }));

	/** Message 10 opens a Tuesday page of 20 rows of 100 px (its separator included); read from `top`, then three
	 *  older Tuesday messages arrive, so message 10 is no longer the first of its day and its separator goes.
	 *  Returns where the text of message `id` sits in the viewport before and after. */
	async function prependAt(top: number, id: number) {
		spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
			this: HTMLElement
		) {
			return new DOMRect(0, 0, 300, this.classList.contains("ca-virtual-list__sep") ? SEP : 100);
		});
		const page = day(10, 20, "Tuesday");
		const older = day(7, 3, "Tuesday");
		const known = new Map([...older, ...page].map((m) => [m.id, 100] as const));
		const screen = render(Harness, { items: page, initialSizes: known, days: true });
		const scroller = await until(() =>
			screen.container.querySelector<HTMLElement>(".ca-virtual-list__scroller")
		);
		await until(() => screen.container.querySelector(".ca-virtual-list__sep"));
		// A 400 px viewport over the rows, well above the end, so nothing pins to it.
		Object.defineProperty(scroller, "clientHeight", { configurable: true, value: 400 });
		Object.defineProperty(scroller, "scrollHeight", { configurable: true, get: () => 2600 });
		// A row is placed at `--_vl-y`; its text starts under its separator, when it has one.
		const textY = () => {
			const row = [
				...screen.container.querySelectorAll<HTMLElement>(".ca-virtual-list__item"),
			].find((li) => li.textContent?.includes(`Message ${id}`));
			if (!row) throw new Error(`message ${id} is not rendered`);
			const sep = row.querySelector(".ca-virtual-list__sep") ? SEP : 0;
			return Number.parseFloat(row.style.getPropertyValue("--_vl-y")) + sep - scroller.scrollTop;
		};
		scroller.scrollTop = top;
		const before = textY();
		await screen.rerender({ items: [...older, ...page] });
		return [before, textY()];
	}

	it("keeps the text of the row being read still when that row loses its separator", async () => {
		// Read from inside message 10, under its separator: its text moves up 24 px in the row.
		const [before, after] = await prependAt(40, 10);
		expect(after).toBe(before);
	});

	it("keeps a row under it still too", async () => {
		// Message 15, read further down: the shorter row above moves it up as much as the scroll does.
		const [before, after] = await prependAt(500, 15);
		expect(after).toBe(before);
	});
});
