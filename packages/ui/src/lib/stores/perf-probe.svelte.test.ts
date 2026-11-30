import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { median, probeFrames } from "../utils/frame-probe.js";
import { perf } from "./perf.svelte.js";

// #665: the runtime frame probe. A fake frame clock drives it (no wall time): `frame(ms)` runs the next
// requested frame `ms` after the previous one.
const html = document.documentElement;
const realRaf = window.requestAnimationFrame;
const realCancel = window.cancelAnimationFrame;
const realMatch = window.matchMedia;
let queue: Array<(t: number) => void> = [];
let now = 1000;
let hidden = false;
let stop = () => {};

/** Runs `n` frames, `ms` apart. */
function frames(n: number, ms: number) {
	for (let i = 0; i < n; i++) {
		const cb = queue.shift();
		now += ms;
		cb?.(now);
	}
}
const setHidden = (h: boolean) => {
	hidden = h;
	document.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(() => {
	queue = [];
	now = 1000;
	hidden = false;
	localStorage.removeItem("ca-perf");
	localStorage.removeItem("ca-perf-probe");
	window.requestAnimationFrame = ((cb: (t: number) => void) => queue.push(cb)) as never;
	window.cancelAnimationFrame = ((id: number) => {
		queue.splice(id - 1, 1);
	}) as never;
	window.matchMedia = ((q: string) => ({
		matches: false,
		media: q,
		addEventListener() {},
		removeEventListener() {},
	})) as never;
	Object.defineProperty(document, "visibilityState", {
		configurable: true,
		get: () => (hidden ? "hidden" : "visible"),
	});
});

afterEach(() => {
	stop();
	window.requestAnimationFrame = realRaf;
	window.cancelAnimationFrame = realCancel;
	window.matchMedia = realMatch;
	delete (document as { visibilityState?: unknown }).visibilityState;
	localStorage.removeItem("ca-perf");
	localStorage.removeItem("ca-perf-probe");
	for (const a of ["data-ca-perf", "data-ca-perf-auto", "data-ca-hidden"]) html.removeAttribute(a);
});

describe("probeFrames (#665)", () => {
	const run = (visible = () => true) => {
		const done = vi.fn();
		probeFrames({
			raf: (cb) => queue.push(cb),
			visible,
			frames: 10,
			warmup: 2,
			done,
		});
		return done;
	};

	it("median ignores one long frame", () => {
		expect(median([16, 16, 900, 16, 16])).toBe(16);
		expect(median([10, 30])).toBe(20);
		expect(median([])).toBe(0);
	});

	it("decides low when the median frame is above 40 ms, once", () => {
		const done = run();
		frames(14, 60);
		expect(done).toHaveBeenCalledTimes(1);
		expect(done.mock.calls[0][0]).toBe("low");
		expect(queue).toHaveLength(0);
	});

	it("decides high at 60 fps and keeps 30 fps (a power-saving cap) high", () => {
		let done = run();
		frames(14, 16.7);
		expect(done.mock.calls[0][0]).toBe("high");
		done = run();
		frames(14, 33.3);
		expect(done.mock.calls[0][0]).toBe("high");
	});

	it("a few slow frames among good ones do not decide low", () => {
		const done = run();
		for (let i = 0; i < 14; i++) frames(1, i % 4 === 3 ? 120 : 16.7);
		expect(done.mock.calls[0][0]).toBe("high");
	});

	it("never measures a hidden page: the window restarts when it is visible again", () => {
		let vis = true;
		const done = run(() => vis);
		frames(6, 16.7);
		vis = false;
		// Hidden frames are slow by nature; they must not count, nor finish the probe.
		frames(30, 500);
		expect(done).not.toHaveBeenCalled();
		vis = true;
		frames(14, 16.7);
		expect(done.mock.calls[0][0]).toBe("high");
	});

	it("a long pause is not a slow frame: it restarts the window", () => {
		const done = run();
		for (let i = 0; i < 8; i++) {
			frames(2, 5000);
			frames(1, 16.7);
		}
		expect(done).not.toHaveBeenCalled();
		frames(14, 16.7);
		expect(done.mock.calls[0][0]).toBe("high");
	});

	it("cancel stops it", () => {
		const done = vi.fn();
		const cancel = probeFrames({
			raf: (cb) => queue.push(cb),
			cancel: () => queue.splice(0),
			visible: () => true,
			frames: 3,
			warmup: 0,
			done,
		});
		cancel();
		frames(5, 100);
		expect(done).not.toHaveBeenCalled();
	});
});

describe("perf store frame probe (#665)", () => {
	it("auto turns low after a slow window, without a reload, and keeps the verdict", () => {
		perf.set("auto");
		stop = perf.init();
		expect(perf.mode).toBe("high");
		frames(80, 60);
		expect(perf.measured).toBe("low");
		expect(perf.mode).toBe("low");
		expect(html.getAttribute("data-ca-perf")).toBe("low");
		expect(localStorage.getItem("ca-perf-probe")).toBe('"low"');
		// One decision: later fast frames change nothing, and it does not measure again.
		expect(queue).toHaveLength(0);
	});

	it("auto stays high on a fast page and does not flip later", () => {
		perf.set("auto");
		stop = perf.init();
		frames(80, 16.7);
		expect(perf.measured).toBe("high");
		expect(perf.mode).toBe("high");
		expect(localStorage.getItem("ca-perf-probe")).toBe('"high"');
		expect(queue).toHaveLength(0);
	});

	it("a forced choice never probes", () => {
		for (const p of ["high", "low"] as const) {
			perf.set(p);
			stop = perf.init();
			expect(queue).toHaveLength(0);
			frames(80, 100);
			expect(perf.measured).toBeUndefined();
			expect(perf.mode).toBe(p);
			stop();
		}
	});

	it("switching to a forced choice mid-probe cancels it", () => {
		perf.set("auto");
		stop = perf.init();
		frames(20, 100);
		perf.set("high");
		frames(80, 100);
		expect(perf.mode).toBe("high");
		expect(perf.measured).toBeUndefined();
		expect(localStorage.getItem("ca-perf-probe")).toBeNull();
	});

	it("does not measure while the page is hidden", () => {
		perf.set("auto");
		stop = perf.init();
		setHidden(true);
		frames(100, 500);
		expect(perf.measured).toBeUndefined();
		expect(perf.mode).toBe("high");
		setHidden(false);
		frames(80, 16.7);
		expect(perf.measured).toBe("high");
	});

	it("a verdict from an earlier visit applies and is not measured again", () => {
		localStorage.setItem("ca-perf", '"auto"');
		localStorage.setItem("ca-perf-probe", '"low"');
		stop = perf.init();
		expect(perf.measured).toBe("low");
		expect(perf.mode).toBe("low");
		expect(queue).toHaveLength(0);
	});

	it("choosing auto again forgets the verdict and measures anew", () => {
		perf.set("auto");
		stop = perf.init();
		frames(80, 60);
		expect(perf.mode).toBe("low");
		perf.set("auto");
		expect(perf.measured).toBeUndefined();
		expect(perf.mode).toBe("high");
		frames(80, 16.7);
		expect(perf.measured).toBe("high");
	});

	it("a device already low skips the probe", () => {
		window.matchMedia = ((q: string) => ({
			matches: q.includes("reduced-transparency"),
			media: q,
			addEventListener() {},
			removeEventListener() {},
		})) as never;
		perf.set("auto");
		stop = perf.init();
		expect(perf.mode).toBe("low");
		expect(queue).toHaveLength(0);
	});
});
