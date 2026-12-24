import { afterEach, describe, expect, it } from "bun:test";
import { density, storedDensity } from "./density.svelte.ts";

const html = document.documentElement;

afterEach(() => {
	localStorage.clear();
	html.style.removeProperty("--ca-density");
});

describe("the density a person picked (#2585)", () => {
	it("is on the page at once, and stored the way the init script replays a token", () => {
		density.setPreference("compact");
		expect(density.preference).toBe("compact");
		expect(html.style.getPropertyValue("--ca-density")).toBe("0.75");
		expect(JSON.parse(localStorage.getItem("ca-density") ?? "")).toEqual({
			"--ca-density": "0.75",
		});
	});

	it("comes back on the next visit, and a broken value is the default", () => {
		density.setPreference("compact");
		expect(storedDensity()).toBe("compact");
		for (const broken of ["{broken", "null", '{"--ca-density":"9"}']) {
			localStorage.setItem("ca-density", broken);
			expect(storedDensity()).toBeUndefined();
		}
	});
});
