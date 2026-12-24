import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { transparency } from "./transparency.svelte.js";

let osAsks = false;
const listeners = new Set<(e: { matches: boolean }) => void>();
const original = window.matchMedia;
const fake = ((query: string) => ({
	get matches() {
		return osAsks && query.includes("prefers-contrast: more");
	},
	addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.add(fn),
	removeEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.delete(fn),
})) as unknown as typeof window.matchMedia;

beforeAll(() => {
	window.matchMedia = fake;
});
afterAll(() => {
	transparency.set("system");
	localStorage.removeItem("ca-transparency");
	window.matchMedia = original;
});

const os = (asks: boolean) => {
	osAsks = asks;
	for (const fn of listeners) fn({ matches: asks });
};
const attr = () => document.documentElement.getAttribute("data-ca-transparency");

beforeEach(() => {
	localStorage.clear();
	transparency.set("system");
	os(false);
});

describe("transparency (#2588)", () => {
	it("follows the OS, contrast included, while the choice is `system`", () => {
		const stop = transparency.init();
		expect(transparency.reduced).toBe(false);
		os(true);
		expect(transparency.reduced).toBe(true);
		expect(attr()).toBeNull();
		stop();
	});

	it("an explicit choice wins over the OS, is stored and is on <html> at once", () => {
		const stop = transparency.init();
		os(true);
		transparency.set(false);
		expect(transparency.preference).toBe("full");
		expect(transparency.reduced).toBe(false);
		expect(attr()).toBe("full");
		transparency.set(true);
		os(false);
		expect(transparency.reduced).toBe(true);
		expect(attr()).toBe("reduced");
		expect(localStorage.getItem("ca-transparency")).toBe('"reduced"');
		stop();
	});
});
