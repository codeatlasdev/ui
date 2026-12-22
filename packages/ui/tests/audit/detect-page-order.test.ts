import { describe, expect, it } from "bun:test";
import type { PageLike } from "../../src/lib/testing/detectors/page-defaults.ts";
import { detectPage } from "../../src/lib/testing/detectors/page.ts";

/** A page that answers nothing and writes down what is done to it. */
function recorder() {
	const did: string[] = [];
	const page = {
		keyboard: { press: async (key: string) => void did.push(key) },
		setViewportSize: async (s: { width: number }) => void did.push(`width ${s.width}`),
		emulateMedia: async () => void did.push("media"),
		evaluate: async (fn: { name: string }) => {
			did.push(fn.name || "read");
			return fn.name ? { findings: [], more: false } : { width: 1280, height: 800 };
		},
	} as unknown as PageLike;
	return { did, page };
}

// #2190: detectors that ran after `reflow` measured what the resize had remounted, before its data was back.
describe("detectPage leaves the page as it found it", () => {
	it("resizes last, and waits for the page after putting the width back", async () => {
		const { did, page } = recorder();
		await detectPage(page, { only: ["reflow", "reduced-motion", "focus-obscured"] });
		expect(did.indexOf("width 320")).toBeGreaterThan(did.lastIndexOf("media"));
		expect(did.indexOf("width 320")).toBeGreaterThan(did.lastIndexOf("Tab"));
		expect(did.slice(did.indexOf("width 1280"))).toEqual(["width 1280", "settle", "rest"]);
	});
});
