import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { frame } from "../../../../tests/_helpers/dom-layer/exit.ts";
import { checkA11y, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { type HeldResize, holdResize } from "../../../../tests/_helpers/dom-layer/resize.ts";
import Harness from "./VirtualList.test.svelte";

const ROW = 100;
const VIEW = 400;

let resize: HeldResize;
const props = ["scrollHeight", "clientHeight", "scrollTop"] as const;
const saved = props.map(
	(p) => [p, Object.getOwnPropertyDescriptor(HTMLElement.prototype, p)] as const
);

const px = (el: Element | null, name: string) =>
	Number.parseFloat((el as HTMLElement | null)?.style.getPropertyValue(name) || "0");
/** A browser's layout of the scroller: its content is the list plus the reserved tail, and it clamps. */
const height = (el: Element) =>
	px(el.querySelector(".ca-virtual-list__list"), "--_vl-h") +
	px(el.querySelector(".ca-x-vlist-tail"), "--_vl-tail");

beforeEach(() => {
	resize = holdResize();
	const top = new WeakMap<Element, number>();
	const clamp = (el: Element, v: number) => Math.max(0, Math.min(v, height(el) - VIEW));
	Object.defineProperties(HTMLElement.prototype, {
		scrollHeight: {
			configurable: true,
			get(this: Element) {
				return Math.max(VIEW, height(this));
			},
		},
		clientHeight: { configurable: true, get: () => VIEW },
		scrollTop: {
			configurable: true,
			get(this: Element) {
				return clamp(this, top.get(this) ?? 0);
			},
			set(this: Element, v: number) {
				top.set(this, clamp(this, v));
			},
		},
	});
});
afterEach(() => {
	resize.restore();
	for (const [p, d] of saved) {
		if (d) Object.defineProperty(HTMLElement.prototype, p, d);
		else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[p];
	}
});

/** Reports every observed row at `ROW` and lets the list settle. */
async function settle() {
	for (let i = 0; i < 4; i++) {
		resize.deliver(ROW);
		await frame();
	}
}

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i, text: `Message ${i}` }));

// #2350: the question goes to the top and its answer grows into the space under it.
describe("VirtualList anchorKey (#2350)", () => {
	it("puts the anchor at the top, holds it, and gives the space back", async () => {
		const sizes = new Map(rows(40).map((r) => [r.id, ROW]));
		const { container, rerender } = render(Harness, { items: rows(10), initialSizes: sizes });
		const box = container.querySelector(".ca-virtual-list__scroller") as HTMLElement;
		const tail = () => px(container.querySelector(".ca-x-vlist-tail"), "--_vl-tail");
		await settle();

		await rerender({ items: rows(11), anchorKey: 10, initialSizes: sizes });
		await settle();
		await until(() => box.scrollTop === 10 * ROW);
		expect(tail()).toBe(VIEW - ROW);
		expect(await checkA11y(container)).toHaveNoViolations();

		await rerender({ items: rows(13), anchorKey: 10, initialSizes: sizes });
		await settle();
		expect([box.scrollTop, tail()]).toEqual([10 * ROW, VIEW - 3 * ROW]);

		await rerender({ items: rows(20), anchorKey: 10, initialSizes: sizes });
		await settle();
		expect([box.scrollTop, tail()]).toEqual([10 * ROW, 0]);
	});

	it("without it the list still follows the tail", async () => {
		const sizes = new Map(rows(40).map((r) => [r.id, ROW]));
		const { container, rerender } = render(Harness, { items: rows(10), initialSizes: sizes });
		const box = container.querySelector(".ca-virtual-list__scroller") as HTMLElement;
		await settle();
		await rerender({ items: rows(20), initialSizes: sizes });
		await settle();
		expect(box.scrollTop).toBe(20 * ROW - VIEW);
		expect(container.querySelector(".ca-x-vlist-tail")).toBeNull();
	});
});
