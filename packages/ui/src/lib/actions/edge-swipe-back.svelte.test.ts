import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { resetMedia, touchScreen } from "../../../tests/media";
import { settled } from "../../../tests/settled";
import { touchDrag, touchPath } from "../../../tests/touch";
import EdgeApp from "./EdgeApp.test.svelte";

// #1105: installed (standalone) apps have no browser Back, so a drag from the left edge goes back.
const real = window.matchMedia;
function standalone(on: boolean) {
	window.matchMedia = ((q: string) =>
		q === "(display-mode: standalone)"
			? ({
					matches: on,
					media: q,
					addEventListener() {},
					removeEventListener() {},
				} as unknown as MediaQueryList)
			: real.call(window, q)) as typeof window.matchMedia;
}
const width = () => document.documentElement.clientWidth;
const height = () => document.documentElement.clientHeight;
const mid = () => Math.round(height() / 2);

afterEach(async () => {
	window.matchMedia = real;
	await resetMedia();
});

describe("edgeSwipeBack (#1105)", () => {
	it("a drag from the left edge past a third of the width goes back", async () => {
		standalone(true);
		await touchScreen();
		const onback = vi.fn();
		await render(EdgeApp, { onback });
		await settled();
		await touchDrag({ x: 6, y: mid() }, { x: Math.ceil(width() / 3) + 20, y: mid() });
		expect(onback).toHaveBeenCalledOnce();
	});

	it("without a handler it calls history.back()", async () => {
		standalone(true);
		await touchScreen();
		const back = vi.spyOn(history, "back").mockImplementation(() => {});
		await render(EdgeApp, {});
		await settled();
		await touchDrag({ x: 6, y: mid() }, { x: width() / 2, y: mid() });
		expect(back).toHaveBeenCalledOnce();
		back.mockRestore();
	});

	it("a shorter drag does not", async () => {
		standalone(true);
		await touchScreen();
		const onback = vi.fn();
		await render(EdgeApp, { onback });
		await settled();
		await touchDrag({ x: 6, y: mid() }, { x: Math.floor(width() / 3) - 30, y: mid() });
		expect(onback).not.toHaveBeenCalled();
	});

	it("a drag that starts away from the 20px edge does not", async () => {
		standalone(true);
		await touchScreen();
		const onback = vi.fn();
		await render(EdgeApp, { onback });
		await settled();
		await touchDrag({ x: 60, y: mid() }, { x: width() - 20, y: mid() });
		expect(onback).not.toHaveBeenCalled();
	});

	it("a vertical drag from the edge does not", async () => {
		standalone(true);
		await touchScreen();
		const onback = vi.fn();
		await render(EdgeApp, { onback });
		await settled();
		await touchDrag({ x: 6, y: 100 }, { x: 40, y: 100 + 300 });
		expect(onback).not.toHaveBeenCalled();
	});

	it("a drag that goes further down than across does not, even past a third of the width", async () => {
		standalone(true);
		await touchScreen();
		const onback = vi.fn();
		await render(EdgeApp, { onback });
		await settled();
		const third = Math.ceil(width() / 3);
		await touchPath([
			{ x: 6, y: 100 },
			{ x: 60, y: 105 },
			{ x: third + 30, y: 400 },
		]);
		expect(onback).not.toHaveBeenCalled();
	});

	it("in a regular browser tab it does nothing and adds nothing", async () => {
		standalone(false);
		await touchScreen();
		const onback = vi.fn();
		await render(EdgeApp, { onback });
		await settled();
		expect(document.querySelector("[data-ca-edge-swipe]")).toBeNull();
		await touchDrag({ x: 6, y: mid() }, { x: width() - 20, y: mid() });
		expect(onback).not.toHaveBeenCalled();
	});

	it("removes its edge strip when the page unmounts", async () => {
		standalone(true);
		await touchScreen();
		const screen = await render(EdgeApp, {});
		expect(document.querySelector("[data-ca-edge-swipe]")).not.toBeNull();
		screen.unmount();
		expect(document.querySelector("[data-ca-edge-swipe]")).toBeNull();
		void page;
	});
});
