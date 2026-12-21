import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { detectOptIn } from "./opt-in.ts";
import { detectPage } from "./page.ts";

// #1849: a scroll box whose scroll does work each step. happy-dom lays nothing out and computes no `overflow`: the
// box gets a 400px window over 20,000px of rows and `overflow-y: auto` here, and its `scrollBy` stands for what a
// scroll sets off in a real page (a handler that blocks, rows that re-measure).
afterEach(() => {
	mock.restore();
	document.body.replaceChildren();
});

function list(onStep: (box: HTMLElement, i: number) => void) {
	mock.restore();
	document.body.innerHTML = `<main><div id="box"><ol><li>Row 1</li></ol></div></main>`;
	const box = document.getElementById("box") as HTMLElement;
	let height = 20000;
	let calls = 0;
	Object.defineProperty(box, "clientHeight", { get: () => 400 });
	Object.defineProperty(box, "scrollHeight", { get: () => height });
	box.scrollBy = () => {
		onStep(box, calls++);
	};
	(box as unknown as { grow: (px: number) => void }).grow = (px) => {
		height += px;
	};
	spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		return this === box ? new DOMRect(0, 0, 300, 400) : new DOMRect();
	});
	const real = window.getComputedStyle.bind(window);
	spyOn(window, "getComputedStyle").mockImplementation((e: Element, p?: string | null) => {
		const s = real(e, p);
		if (e !== box) return s;
		return new Proxy(s, {
			get: (t, k) => (k === "overflowY" ? "auto" : Reflect.get(t, k)),
		});
	});
	return box;
}
const busy = (ms: number) => {
	const end = performance.now() + ms;
	while (performance.now() < end);
};
const jank = async (o: { jankFrameMs?: number; jankDriftPx?: number } = {}) =>
	(await detectOptIn(window, { only: ["scroll-jank"], ...o })).map((f) => f.message);

describe("scroll-jank (#1849)", () => {
	it("reports a frame a scroll handler blocks, and gives the box its position back", async () => {
		const box = list((_, i) => i === 5 && busy(120));
		box.scrollTop = 0;
		expect(await jank({ jankFrameMs: 100 })).toEqual([
			expect.stringMatching(
				/^Scrolling <div> stutters: its longest frame took \d{3,}ms \(\d+ of 34 over 100ms\)$/
			),
		]);
		expect(box.scrollTop).toBe(0);
	});

	it("reports content that grows while it scrolls, and passes a steady one", async () => {
		list((box) => (box as unknown as { grow: (px: number) => void }).grow(30));
		expect(await jank({ jankFrameMs: 1000 })).toEqual([
			"Scrolling <div> stutters: its content height moved 1020px",
		]);
		list(() => {});
		expect(await jank({ jankFrameMs: 1000 })).toEqual([]);
	});

	it("is not a detector of detectPage", async () => {
		list((_, i) => i === 0 && busy(120));
		expect((await detectPage(window)).some((f) => f.detector === "scroll-jank")).toBe(false);
		await expect(detectPage(window, { only: ["scroll-jank" as never] })).rejects.toThrow(
			"unknown detector: scroll-jank"
		);
	});
});
