import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { Glob } from "bun";
import { OVERLAY_CENSUS } from "./overlay-census";

// #1299: a component that opens a `<dialog>` or a `FloatingLayer` is a floating panel over the page.
// Each one is either measured by the opaque-overlay browser tests (`overlay-panels.ts`) or listed
// with the reason it is outside the contract, so a new overlay cannot ship without either.
const DIR = new URL("../src/lib/components/", import.meta.url).pathname;
const OPENS = /^\s*<(dialog|FloatingLayer)\b/m;

const overlays = [...new Glob("**/*.svelte").scanSync(DIR)]
	.filter((f) => !f.endsWith(".test.svelte") && f !== "Popover/FloatingLayer.svelte")
	.filter((f) => OPENS.test(readFileSync(DIR + f, "utf8")))
	.sort();

describe("overlay census (#1299)", () => {
	it("every overlay component is measured or has a reason", () => {
		expect(overlays).toEqual(Object.keys(OVERLAY_CENSUS).sort());
	});

	it("the measured ones are the ones overlay-panels.ts mounts", () => {
		const source = readFileSync(new URL("./overlay-panels.ts", import.meta.url), "utf8");
		const mounted = [...source.matchAll(/file: "([^"]+)"/g)].map((m) => m[1]).sort();
		const measured = Object.entries(OVERLAY_CENSUS)
			.filter(([, how]) => how === "measured")
			.map(([f]) => f)
			.sort();
		expect(mounted).toEqual(measured);
	});
});
