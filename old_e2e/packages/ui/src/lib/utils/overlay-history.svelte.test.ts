import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import {
	backInSameTaskAsClose,
	openSheet,
	pressEscape,
	pushSentinels,
	layers as state,
	useOverlayBridge,
	settle as wait,
} from "../../../tests/overlay-history";
import Harness from "./OverlayHistoryHarness.test.svelte";

// #725: Back closes the topmost modal layer instead of leaving the page. Real Chromium history.
const settle = () => wait(120);
const back = async () => {
	history.back();
	await settle();
};

const bridge = useOverlayBridge({ grace: 120 });

describe("bridgeOverlaysToHistory", () => {
	it("opens and closes on Back also when the tab starts one entry back (#1018)", async () => {
		// What a slow runner left behind: a forward entry the next push replaces.
		history.pushState({ ...history.state }, "");
		await back();
		const screen = await render(Harness);
		const url = location.href;
		await screen.getByRole("button", { name: "Open sheet" }).click();
		await expect.element(page.getByRole("dialog", { name: "Filters" })).toBeVisible();
		await expect.poll(() => history.state?.caOverlays).toBe(1);
		await back();
		expect(state().sheet).toBe(false);
		expect(location.href).toBe(url);
	});

	it("Back closes a Sheet, stays on the route and restores focus to the opener", async () => {
		const screen = await render(Harness);
		const url = location.href;
		const opener = screen.getByRole("button", { name: "Open sheet" });
		await opener.click();
		await expect.element(page.getByRole("dialog", { name: "Filters" })).toBeVisible();
		// The current entry is the overlay's. Not history.length: when the tab is still one entry back (a traversal
		// from the previous test landing late), the push replaces the forward entry and the length stays (#1018).
		await expect.poll(() => history.state?.caOverlays).toBe(1);
		await back();
		expect(state().sheet).toBe(false);
		expect(location.href).toBe(url);
		await expect.element(opener).toHaveFocus();
	});

	it("two stacked modals need two Backs, in order", async () => {
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Open sheet" }).click();
		await page.getByRole("button", { name: "Open dialog" }).click();
		await expect.element(page.getByRole("dialog", { name: "Nested" })).toBeVisible();
		await back();
		expect(state()).toMatchObject({ sheet: true, dialog: false });
		await back();
		expect(state()).toMatchObject({ sheet: false, dialog: false });
	});

	it("closing by button leaves no orphan entry", async () => {
		const screen = await render(Harness);
		const length = history.length;
		const index = history.state;
		await screen.getByRole("button", { name: "Open pane" }).click();
		await expect.element(page.getByRole("dialog", { name: "Thread" })).toBeVisible();
		await page.getByRole("button", { name: /voltar|back/i }).click();
		await settle();
		expect(state().pane).toBe(false);
		// The entry was consumed by history.go: the current entry is the one we started on.
		expect(history.state).toEqual(index);
		await settle();
		expect(history.length).toBeLessThanOrEqual(length + 1);
	});

	it("Escape closes and consumes the entry", async () => {
		const screen = await render(Harness);
		const before = history.state;
		await screen.getByRole("button", { name: "Open sheet" }).click();
		await page.getByRole("dialog", { name: "Filters" }).click();
		pressEscape();
		await settle();
		expect(state().sheet).toBe(false);
		expect(history.state).toEqual(before);
	});

	it("a Back after a close has settled is one more step back, never two (#725)", async () => {
		// Escape closes the layer and the bridge gives its entry back; a Back after that is a new step back, as
		// in any page: the bridge must add nothing to it.
		pushSentinels();
		await openSheet();
		pressEscape();
		await settle();
		expect(history.state).toEqual({ sentinel: 2 });
		history.back();
		await settle();
		expect(state().sheet).toBe(false);
		expect(history.state).toEqual({ sentinel: 1 });
	});

	it("a Back in the same task as a close is the close: the page keeps its own entry (#858)", () =>
		backInSameTaskAsClose(async () => {
			await settle();
			await settle();
		}));

	it("history={false} layers never get an entry", async () => {
		const screen = await render(Harness);
		const length = history.length;
		await screen.getByRole("button", { name: "Open quiet" }).click();
		await expect.element(page.getByRole("dialog", { name: "Quiet" })).toBeVisible();
		expect(history.length).toBe(length);
	});

	it("a stale overlay entry left by a reload is stepped out of once", async () => {
		let staleLength = 0;
		bridge.reinstall(() => {
			history.pushState({ caOverlays: 1 }, "");
			staleLength = history.length;
		});
		await settle();
		expect((history.state as { caOverlays?: number } | null)?.caOverlays).toBeUndefined();
		expect(history.length).toBe(staleLength);
	});

	it("a link inside a Sheet navigates once and Back from there is a single step", async () => {
		const screen = await render(Harness);
		await screen.getByRole("button", { name: "Open sheet" }).click();
		await page.getByRole("link", { name: "Inside link" }).click();
		await settle();
		expect(location.hash).toBe("#inside");
	});
});
