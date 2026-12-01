import { cdp, page } from "vitest/browser";
import { reducedMotion } from "../src/lib/stores/reduced-motion.svelte.js";
import { VIEWPORTS } from "./viewports";

/** `prefers-reduced-motion: reduce` for the page, and the store that mirrors it. Pair with `resetMedia` in `afterEach`. */
export async function reduceMotion(): Promise<void> {
	await cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "reduce" }],
	});
	reducedMotion.init();
}

/** A phone: a 390 px viewport and a coarse pointer (`(pointer: coarse)` matches). */
export async function touchScreen(): Promise<void> {
	await page.viewport(...VIEWPORTS.mobile);
	await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
}

export async function resetMedia(): Promise<void> {
	await cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
	});
	await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: false });
	await page.viewport(...VIEWPORTS.desktop);
	reducedMotion.init();
}
