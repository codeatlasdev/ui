import { afterEach, beforeEach, expect } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "../src/lib/utils/OverlayHistoryHarness.test.svelte";
import { bridgeOverlaysToHistory } from "../src/lib/utils/overlay-history.js";
import { VIEWPORTS } from "./viewports";

/** The open/closed state the harness prints for each layer. */
export const layers = () =>
	JSON.parse(document.querySelector('[data-testid="state"]')?.textContent ?? "{}") as Record<
		string,
		boolean
	>;

// real-time: popstate after history.go/back/traverseTo is delivered by the browser's own traversal, which no fake clock owns.
export const settle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Every test of the enclosing `describe` runs on a mobile viewport with a fresh bridge. `grace` is how long a close's late popstate gets before the bridge is torn down:
 * tearing it down earlier let the next test's bridge read it as a Back, and its own go(-1) then stepped past the
 * start and unloaded the test page (#725).
 */
export function useOverlayBridge({ grace }: { grace: number }) {
	let stop = () => {};
	beforeEach(async () => {
		await page.viewport(VIEWPORTS.mobile[0], VIEWPORTS.mobile[1]);
		// An earlier file in the same tab can leave an overlay entry under the page; the bridge would step out of it with
		// an async Back that the test's first push then truncates (history.length L, not L + 1). Start every test clean.
		if (history.state?.caOverlays)
			history.replaceState({ ...history.state, caOverlays: undefined }, "");
		stop = bridgeOverlaysToHistory();
	});
	afterEach(async () => {
		await settle(grace);
		stop();
	});
	return {
		/** Tears the bridge down, runs `prepare` (e.g. leaves a stale entry), and installs a new bridge. */
		reinstall(prepare: () => void) {
			stop();
			prepare();
			stop = bridgeOverlaysToHistory();
		},
	};
}

/** Two sentinel entries keep the test page in the document whatever the bridge does. */
export function pushSentinels() {
	history.pushState({ sentinel: 1 }, "");
	history.pushState({ sentinel: 2 }, "");
}

/** Renders the harness and opens its Sheet. */
export async function openSheet() {
	const screen = await render(Harness);
	await screen.getByRole("button", { name: "Open sheet" }).click();
	await expect.element(page.getByRole("dialog", { name: "Filters" })).toBeVisible();
	return screen;
}

/** Escape on the document: the close the bridge answers with history.go(-1). Synchronous on purpose (#858). */
export const pressEscape = () =>
	document.dispatchEvent(
		new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
	);

/**
 * #858: Escape closes the layer and the bridge starts history.go(-1); a user Back before it lands is a second
 * traversal. The entry that Back stood for is the one the close already gives back, so the page must end on
 * sentinel 2, not step past it to sentinel 1. `wait` lets the browser deliver the traversals.
 */
export async function backInSameTaskAsClose(wait: () => Promise<void>) {
	pushSentinels();
	await openSheet();
	pressEscape();
	history.back();
	await wait();
	expect(layers().sheet).toBe(false);
	expect(history.state).toEqual({ sentinel: 2 });
}
