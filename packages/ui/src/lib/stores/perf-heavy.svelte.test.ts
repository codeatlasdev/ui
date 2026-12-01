import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetWebglProbe } from "../utils/webgl.js";
import { perf } from "./perf.svelte.js";
import { reducedMotion } from "./reduced-motion.svelte.js";

// #746: one JS verdict for "is a decorative WebGL scene worth it here", from the signals #665 already reads.
const realMatchMedia = window.matchMedia;
const nav = navigator as unknown as Record<string, unknown>;
let queries: Record<string, boolean> = {};
let getContext: ReturnType<typeof vi.spyOn>;
let stop = () => {};

function pin(name: string, value: unknown) {
	Object.defineProperty(navigator, name, { value, configurable: true });
}

beforeEach(() => {
	queries = {};
	localStorage.removeItem("ca-perf");
	window.matchMedia = ((q: string) => ({
		get matches() {
			return Object.entries(queries).some(([k, v]) => v && q.includes(k));
		},
		addEventListener() {},
		removeEventListener() {},
	})) as unknown as typeof window.matchMedia;
	pin("hardwareConcurrency", 8);
	pin("deviceMemory", 8);
	pin("connection", { saveData: false, effectiveType: "4g" });
	pin("userAgent", "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/130 Safari/537.36");
	getContext = vi
		.spyOn(HTMLCanvasElement.prototype, "getContext")
		.mockImplementation((() => ({ getExtension: () => null })) as never);
	forgetWebglProbe();
	perf.set("high");
	stop = perf.init();
	reducedMotion.init();
});

afterEach(() => {
	stop();
	getContext.mockRestore();
	window.matchMedia = realMatchMedia;
	for (const k of ["hardwareConcurrency", "deviceMemory", "connection", "userAgent"])
		Reflect.deleteProperty(navigator, k);
	void nav;
	localStorage.removeItem("ca-perf");
	document.documentElement.removeAttribute("data-ca-perf");
	forgetWebglProbe();
});

describe("perf.allowHeavyEffects (#746)", () => {
	it("is true on a capable device with WebGL and no reduced motion", () => {
		expect(perf.allowHeavyEffects).toBe(true);
	});

	it("is false in the low mode", () => {
		perf.set("low");
		expect(perf.allowHeavyEffects).toBe(false);
	});

	it("is false for each weak-device signal", () => {
		for (const [name, value] of [
			["hardwareConcurrency", 2],
			["deviceMemory", 2],
			["connection", { saveData: true }],
			["connection", { effectiveType: "2g" }],
		] as const) {
			pin(name, value);
			stop();
			stop = perf.init();
			expect(perf.allowHeavyEffects, `${name}=${JSON.stringify(value)}`).toBe(false);
			pin("hardwareConcurrency", 8);
			pin("deviceMemory", 8);
			pin("connection", { saveData: false, effectiveType: "4g" });
			stop();
			stop = perf.init();
		}
		expect(perf.allowHeavyEffects).toBe(true);
	});

	it("is false while a forced high mode meets a device that asked for less", () => {
		pin("hardwareConcurrency", 2);
		stop();
		stop = perf.init();
		expect(perf.mode).toBe("high");
		expect(perf.allowHeavyEffects).toBe(false);
	});

	it("is false under prefers-reduced-motion", () => {
		queries["prefers-reduced-motion"] = true;
		reducedMotion.init();
		expect(perf.allowHeavyEffects).toBe(false);
	});

	it("is false without a WebGL context, and releases the probe's context", () => {
		forgetWebglProbe();
		getContext.mockImplementation((() => null) as never);
		expect(perf.allowHeavyEffects).toBe(false);
		const lose = vi.fn();
		forgetWebglProbe();
		getContext.mockImplementation((() => ({
			getExtension: () => ({ loseContext: lose }),
		})) as never);
		expect(perf.allowHeavyEffects).toBe(true);
		expect(lose).toHaveBeenCalledTimes(1);
	});

	it("falls back from webgl2 to webgl, and probes once", () => {
		forgetWebglProbe();
		getContext.mockImplementation(((kind: string) =>
			kind === "webgl" ? { getExtension: () => null } : null) as never);
		expect(perf.allowHeavyEffects).toBe(true);
		const calls = getContext.mock.calls.length;
		expect(perf.allowHeavyEffects).toBe(true);
		expect(getContext.mock.calls.length).toBe(calls);
	});
});
