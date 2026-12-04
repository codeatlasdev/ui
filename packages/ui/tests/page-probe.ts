import { afterEach } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import type { PageLike } from "../src/lib/testing/detectors/page.js";

/** The page detectors a text-size probe runs: what a larger font or looser spacing cuts. */
export const TEXT_PROBES = { only: ["text-zoom", "text-spacing"] };

/** After each test: the zoom/spacing styles the probes left on <html> are removed and the viewport is a phone again. */
export function useTextProbeReset() {
	afterEach(async () => {
		document.documentElement.removeAttribute("style");
		await page.viewport(414, 896);
	});
}

/** The slice of a Playwright `Page` the detectors drive, over Vitest browser mode (Chromium). */
export const playwrightLike = (): PageLike => ({
	evaluate: (fn, arg) => Promise.resolve(fn(arg as never)),
	keyboard: {
		press: async (key) => {
			await userEvent.keyboard(`{${key}}`);
		},
	},
	setViewportSize: async ({ width, height }) => {
		await page.viewport(width, height);
	},
	emulateMedia: async ({ reducedMotion }) => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: reducedMotion ?? "" }],
		});
	},
});
