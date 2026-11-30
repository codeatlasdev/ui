import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { perf } from "./perf.svelte.js";

// #665: the store and the stylesheet agree through <html data-ca-perf>; `auto` follows the device live.
const html = document.documentElement;
const real = window.matchMedia;
let reduce = false;
const listeners = new Set<() => void>();
let stop = () => {};

beforeEach(() => {
	localStorage.removeItem("ca-perf");
	reduce = false;
	listeners.clear();
	window.matchMedia = ((q: string) => ({
		get matches() {
			return q.includes("reduced-transparency") && reduce;
		},
		addEventListener: (_: string, fn: () => void) => listeners.add(fn),
		removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
	})) as unknown as typeof window.matchMedia;
});

afterEach(() => {
	stop();
	window.matchMedia = real;
	localStorage.removeItem("ca-perf");
	for (const a of ["data-ca-perf", "data-ca-perf-auto"]) html.removeAttribute(a);
});

describe("perf store (#665)", () => {
	it("set persists the choice and reflects it to <html>", () => {
		perf.set("low");
		expect(perf.mode).toBe("low");
		expect(html.getAttribute("data-ca-perf")).toBe("low");
		expect(html.hasAttribute("data-ca-perf-auto")).toBe(false);
		expect(localStorage.getItem("ca-perf")).toBe('"low"');
		perf.set("high");
		expect(html.getAttribute("data-ca-perf")).toBe("high");
	});

	it("auto follows the device, also when it changes while the page is open", () => {
		perf.set("auto");
		stop = perf.init();
		expect(perf.mode).toBe("high");
		expect(html.hasAttribute("data-ca-perf-auto")).toBe(true);
		reduce = true;
		for (const fn of listeners) fn();
		expect(perf.mode).toBe("low");
		expect(perf.deviceLow).toBe(true);
		expect(html.getAttribute("data-ca-perf")).toBe("low");
		// A forced choice ignores the device.
		perf.set("high");
		expect(perf.mode).toBe("high");
	});

	it("init picks up what the init script resolved when nothing is stored", () => {
		html.setAttribute("data-ca-perf", "low");
		html.setAttribute("data-ca-perf-auto", "");
		reduce = true;
		stop = perf.init();
		expect(perf.preference).toBe("auto");
		expect(perf.mode).toBe("low");
	});
});
