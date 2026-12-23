import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./StickyActions.test.svelte";

// #2293: a `PageShell` in a route with no app shell has `overflow-y: auto` and grows with its content, so the window
// scrolls and the shell does not. The offset for what fixed bars cover was read from the shell's far end: 354 px.
const WINDOW = 844;
const happy = (
	window as unknown as { happyDOM: { setViewport(v: { width: number; height: number }): void } }
).happyDOM;
const initial = { width: window.innerWidth, height: window.innerHeight };
const set = (el: Element, sizes: Record<string, number>) => {
	for (const [name, value] of Object.entries(sizes))
		Object.defineProperty(el, name, { value, configurable: true });
};

function mounted(box: { height: number; content: number; pad?: string }, page: number) {
	set(document.documentElement, { clientHeight: WINDOW, scrollHeight: page });
	const { container } = render(Harness, {
		size: (el: HTMLElement) => {
			set(el, { clientHeight: box.height, scrollHeight: box.content });
			if (box.pad) el.style.paddingBottom = box.pad;
			el.getBoundingClientRect = () => new DOMRect(0, 0, 390, box.height);
		},
	});
	const bar = container.querySelector(".ca-sticky-actions") as HTMLElement;
	return { container, clear: bar.style.getPropertyValue("--ca-sticky-clear").trim() };
}

// A phone: from 900px up the bar is an inline row.
beforeEach(() => happy.setViewport({ width: 390, height: WINDOW }));
afterEach(() => {
	happy.setViewport(initial);
	for (const name of ["clientHeight", "scrollHeight"])
		Reflect.deleteProperty(document.documentElement, name);
});

describe("StickyActions: the edge it rests on (#2293)", () => {
	it("is the window's when the box around it grows and the window scrolls", async () => {
		const { container, clear } = mounted({ height: 1198, content: 1198 }, 1198);
		expect(clear).toBe("0px");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("is the visible part of its own scroller when that one scrolls", () => {
		expect(mounted({ height: 900, content: 2000 }, 900).clear).toBe("56px");
	});

	it("is the scroller's edge, not the end of its padding (#2419)", () => {
		expect(mounted({ height: WINDOW, content: 2000, pad: "40px" }, WINDOW).clear).toBe("-40px");
	});

	it("keeps the keyboard focus of its scroller above it, and lets go when it leaves (#2419)", async () => {
		const native = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight")!;
		Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, value: 68 });
		try {
			set(document.documentElement, { clientHeight: WINDOW, scrollHeight: WINDOW });
			const { container, rerender } = render(Harness, {
				size: (el: HTMLElement) => set(el, { clientHeight: WINDOW, scrollHeight: 2000 }),
			});
			const scroller = container.querySelector<HTMLElement>("[data-scroller]")!;
			expect(scroller.style.scrollPaddingBottom).toBe("68px");
			await rerender({ shown: false });
			expect(scroller.style.scrollPaddingBottom).toBe("");
		} finally {
			Object.defineProperty(HTMLElement.prototype, "offsetHeight", native);
		}
	});
});

describe("StickyActions: how far it bleeds (#2728)", () => {
	/** A page whose content sits `gutter` px from both edges of a 390 px window; how far the bar may reach past it. */
	const room = (gutter: number) => {
		Object.defineProperty(document.documentElement, "clientWidth", {
			value: 390,
			configurable: true,
		});
		try {
			const { container } = render(Harness, {
				size: (el: HTMLElement) => {
					set(el, { clientWidth: 390 });
					el.style.paddingLeft = el.style.paddingRight = `${gutter}px`;
					el.getBoundingClientRect = () => new DOMRect(0, 0, 390, WINDOW);
				},
			});
			const bar = container.querySelector(".ca-sticky-actions") as HTMLElement;
			return bar.style.getPropertyValue("--ca-sticky-room").trim();
		} finally {
			Reflect.deleteProperty(document.documentElement, "clientWidth");
		}
	};

	it("is never more than the gutter the page has", () => {
		expect([0, 8, 24].map(room)).toEqual(["0px", "8px", "24px"]);
	});
});
