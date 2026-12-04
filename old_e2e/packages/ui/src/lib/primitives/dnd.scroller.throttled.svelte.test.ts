import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./dnd.test.svelte";

// #1531: the board auto-scroll under a starved CPU, where frames arrive late and unevenly. The frames
// run on a controlled clock, so the result is the same at any CPU rate; this file holds that to account.
const FRAME_MS = 16;
const center = (el: HTMLElement) => {
	const r = el.getBoundingClientRect();
	return [r.left + r.width / 2, r.top + r.height / 2] as const;
};
function pointer(type: string, x: number, y: number, target?: EventTarget) {
	(target ?? document).dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			composed: true,
			clientX: x,
			clientY: y,
			pointerId: 7,
			pointerType: "mouse",
			isPrimary: true,
			button: 0,
		})
	);
}

describe.each([6, 12])("dnd scroller under %dx CPU throttle (#1531)", (rate) => {
	beforeEach(async () => {
		await cdp().send("Emulation.setCPUThrottlingRate", { rate });
	});
	afterEach(async () => {
		vi.useRealTimers();
		await cdp().send("Emulation.setCPUThrottlingRate", { rate: 1 });
	});

	it.each([1, 2, 3])("past the edge is never slower than at the edge, run %d", async () => {
		const screen = await render(Harness, {
			props: { scroller: true, initial: { a: ["a1", "a2"], b: ["b1"], c: ["c1"], d: ["d1"] } },
		});
		const c = screen.container;
		const board = c.querySelector("[data-testid=board]") as HTMLElement;
		const br = board.getBoundingClientRect();
		const grip = c.querySelector('[data-dnd-item="a1"] .grip') as HTMLElement;
		const [x, y] = center(grip);
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
		pointer("pointerdown", x, y, grip);
		pointer("pointermove", x, y + 6);
		const travel = async (px: number) => {
			board.scrollLeft = 0;
			pointer("pointermove", px, br.top + 20);
			await vi.advanceTimersByTimeAsync(FRAME_MS);
			const from = board.scrollLeft;
			await vi.advanceTimersByTimeAsync(4 * FRAME_MS);
			return Math.abs(board.scrollLeft - from);
		};
		const edge = await travel(br.right - 1);
		const past = await travel(br.right + 28);
		expect(edge).toBeGreaterThanOrEqual(53);
		expect(past).toBeGreaterThanOrEqual(56);
		expect(past).toBeGreaterThanOrEqual(edge);
		pointer("pointerup", br.right + 28, br.top + 20);
	});
});
