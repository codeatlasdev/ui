import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";
import { frame } from "../../../../tests/_helpers/dom-layer/exit.ts";
import {
	checkA11y,
	type Rendered,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { type HeldResize, holdResize } from "../../../../tests/_helpers/dom-layer/resize.ts";
import Harness from "./VirtualList.test.svelte";
import Plain from "./VirtualListPlain.test.svelte";

/** A row as a browser lays it out at a 15 px root: a height a ResizeObserver rounds to 0.01 px (#1833). */
const ROW = 101.4375;
const STORED = Math.round(ROW * 100) / 100;

let resize: HeldResize;
const deliver = () => resize.deliver(ROW);
beforeEach(() => {
	resize = holdResize();
	// Every row has the same laid-out box, and so does `getBoundingClientRect` (no transform).
	spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
		new DOMRect(0, 0, 300, ROW)
	);
});
afterEach(() => {
	resize.restore();
	mock.restore();
});

describe("VirtualList onatbottomchange on a swap (#2232)", () => {
	it("says the reader is at the end again when another list opens there", async () => {
		const said: boolean[] = [];
		const list = (from: number) =>
			Array.from({ length: 30 }, (_, i) => ({ id: from + i, text: `Message ${from + i}` }));
		const { container, rerender } = render(Harness, {
			items: list(0),
			onatbottomchange: (b: boolean) => said.push(b),
		});
		const box = container.querySelector(".ca-vlist__scroller, [role=region]") as HTMLElement;
		Object.defineProperties(box, { scrollHeight: { value: 3000 }, clientHeight: { value: 400 } });
		await frame();
		box.scrollTop = 100;
		box.dispatchEvent(new Event("scroll"));
		await until(() => said.at(-1) === false || null);
		await rerender({ items: list(1000) });
		// With the swap, not a frame later: the app decides on it whether the new last row is unread.
		expect(said).toEqual([false, true]);
	});
});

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

describe("VirtualList opening at the end (#1833)", () => {
	/**
	 * A 600 px scroller over `content.px` that clamps `scrollTop` to the content as a browser's layout does, on write
	 * and on read (happy-dom does neither). Traced in WebKit: the scroll event of the pin (or of the clamp of a shorter
	 * list) lands after the rows at the end were measured taller than their estimates.
	 */
	async function scroller(
		run: (el: HTMLElement, content: { px: number; view: number }, screen: Rendered) => Promise<void>
	) {
		const content = { px: 3000, view: 600 };
		const top = new WeakMap<Element, number>();
		const own = (el: Element) => el.classList.contains("ca-virtual-list__scroller");
		const clamp = (v: number) => Math.max(0, Math.min(v, content.px - content.view));
		const props = ["scrollHeight", "clientHeight", "scrollTop"] as const;
		const saved = props.map(
			(p) => [p, Object.getOwnPropertyDescriptor(Element.prototype, p)] as const
		);
		Object.defineProperties(HTMLElement.prototype, {
			scrollHeight: {
				configurable: true,
				get(this: Element) {
					return own(this) ? content.px : 0;
				},
			},
			clientHeight: {
				configurable: true,
				get(this: Element) {
					return own(this) ? content.view : 0;
				},
			},
			scrollTop: {
				configurable: true,
				get(this: Element) {
					return clamp(top.get(this) ?? 0);
				},
				set(this: Element, v: number) {
					top.set(this, clamp(v));
				},
			},
		});
		try {
			const screen = render(Harness, {});
			const el = await until(() =>
				screen.container.querySelector<HTMLElement>(".ca-virtual-list__scroller")
			);
			await frame();
			await frame();
			await run(el, content, screen);
		} finally {
			for (const p of props) Reflect.deleteProperty(HTMLElement.prototype, p);
			for (const [p, d] of saved) if (d) Object.defineProperty(Element.prototype, p, d);
		}
	}
	/** The rows at the end are measured taller, then the late scroll event lands. */
	async function grow(el: HTMLElement, content: { px: number }, px: number) {
		content.px = px;
		el.dispatchEvent(new Event("scroll"));
		deliver();
		await frame();
		await frame();
	}

	it("stays pinned when its own scroll event arrives after the last rows grew", () =>
		scroller(async (el, content) => {
			expect(el.scrollTop).toBe(2400);
			await grow(el, content, 3400);
			expect(el.scrollTop).toBe(2800);
		}));

	// Chromium on Android: the keyboard closes over the browser's own bar, so the box grows and shrinks in two frames, and
	// the scroll event of the first clamp lands in the second height (#2870).
	it("stays on the last row while a keyboard opens and closes", () =>
		scroller(async (el, content) => {
			const box = async (view: number, late = false) => {
				content.view = view;
				// Layout clamps the offset at once.
				const { scrollTop } = el;
				el.scrollTop = scrollTop;
				if (late) return;
				deliver();
				await frame();
				await frame();
			};
			await box(300);
			expect(el.scrollTop).toBe(2700);
			await box(660, true);
			await box(580, true);
			el.dispatchEvent(new Event("scroll"));
			await box(580);
			expect(el.scrollTop).toBe(2420);
			// The reader still leaves the end by a scroll of their own.
			el.scrollTop = 1000;
			el.dispatchEvent(new Event("scroll"));
			await box(300);
			expect(el.scrollTop).toBe(1000);
		}));

	it("opens a shorter list swapped in at its newest row", () =>
		scroller(async (el, content, screen) => {
			// Layout clamps the old offset to the shorter list before the pin runs: the pin writes no change.
			content.px = 2000;
			await screen.rerender({
				items: Array.from({ length: 12 }, (_, i) => ({ id: 100 + i, text: `B ${i}` })),
			});
			await frame();
			await frame();
			expect(el.scrollTop).toBe(1400);
			await grow(el, content, 2400);
			expect(el.scrollTop).toBe(1800);
		}));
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

describe("VirtualList plain (#1804)", () => {
	it("windows 100k rows as divs, with no list semantics, header and footer in the scroll", async () => {
		const { container, exports } = render(Plain, {});
		const scroller = (exports.getScroller as () => HTMLElement | null)();
		expect(scroller?.classList.contains("ca-virtual-list__scroller")).toBe(true);
		const rows = container.querySelectorAll(".ca-virtual-list__item");
		expect(rows.length).toBeGreaterThan(0);
		expect(rows.length).toBeLessThan(80);
		expect(rows[0].tagName).toBe("DIV");
		expect(rows[0].hasAttribute("aria-posinset")).toBe(false);
		expect(container.querySelector("ul, li, [role='region']")).toBeNull();
		expect(scroller?.querySelector("[data-testid='head']")).not.toBeNull();
		expect(scroller?.querySelector("[data-testid='foot']")).not.toBeNull();
		expect(rows[0].textContent?.trim()).toBe("line 1");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("VirtualList header at the top (#1804)", () => {
	it("opens on the header: measuring it at scroll 0 does not scroll it away", async () => {
		const { exports } = render(Plain, { count: 200 });
		const scroller = (exports.getScroller as () => HTMLElement)();
		deliver();
		await frame();
		await frame();
		expect(scroller.scrollTop).toBe(0);
	});
});
