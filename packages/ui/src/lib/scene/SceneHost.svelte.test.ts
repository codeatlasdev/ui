import { flushSync } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import Harness from "./SceneHostHarness.test.svelte";
import Scene from "./SceneStub.test.svelte";

// #746: a lazy decorative scene: static fallback first, the chunk only where it is worth it.
const loader = () => vi.fn(async () => ({ default: Scene }));
const sceneEl = () => document.querySelector<HTMLElement>('[data-testid="scene"]');
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

afterEach(() => {
	vi.useRealTimers();
	Reflect.deleteProperty(document, "visibilityState");
	document.dispatchEvent(new Event("visibilitychange"));
	window.scrollTo(0, 0);
});

describe("SceneHost (#746)", () => {
	it("paints the fallback at once, then swaps in the scene, and passes axe", async () => {
		const load = loader();
		const screen = await render(Harness, { load });
		await expect.element(screen.getByTestId("scene")).toBeVisible();
		expect(load).toHaveBeenCalledTimes(1);
		expect(screen.container.querySelector('[data-testid="fallback"]')).toBeNull();
		expect(screen.container.querySelector(".ca-scene-host")?.getAttribute("data-state")).toBe(
			"live"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("never requests the chunk where the gate fails, and keeps the fallback", async () => {
		const load = loader();
		const screen = await render(Harness, { load, allow: false });
		await frame();
		await frame();
		expect(load).not.toHaveBeenCalled();
		await expect.element(screen.getByTestId("fallback")).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("waits to be visible: a host below the fold loads when scrolled to", async () => {
		const load = loader();
		await render(Harness, { load, offset: 2500 });
		await frame();
		expect(load).not.toHaveBeenCalled();
		window.scrollTo(0, 2400);
		await expect.poll(() => load.mock.calls.length).toBe(1);
	});

	it("hold keeps the chunk back; released, it waits holdDelay before asking", async () => {
		const load = loader();
		const ctl = $state({ hold: true, allow: false });
		await render(Harness, { load, ctl, holdDelay: 400 });
		await frame();
		await frame();
		// The clock is fake only from here, so what is scheduled below is under test's control.
		vi.useFakeTimers();
		ctl.allow = true;
		flushSync();
		vi.advanceTimersByTime(10_000);
		expect(load).not.toHaveBeenCalled();
		ctl.hold = false;
		flushSync();
		vi.advanceTimersByTime(399);
		expect(load).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(load).toHaveBeenCalledTimes(1);
	});

	it("without hold the chunk is asked for at once, whatever holdDelay says", async () => {
		const load = loader();
		await render(Harness, { load, holdDelay: 60_000 });
		await expect.poll(() => load.mock.calls.length).toBe(1);
	});

	it("tells the scene to pause while the page is hidden, and resumes", async () => {
		const load = loader();
		await render(Harness, { load });
		await expect.poll(() => sceneEl()?.getAttribute("data-paused")).toBe("false");
		Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
		document.dispatchEvent(new Event("visibilitychange"));
		await expect.poll(() => sceneEl()?.getAttribute("data-paused")).toBe("true");
		Reflect.deleteProperty(document, "visibilityState");
		document.dispatchEvent(new Event("visibilitychange"));
		await expect.poll(() => sceneEl()?.getAttribute("data-paused")).toBe("false");
	});

	it("pauses the scene once it scrolls out of view", async () => {
		const load = loader();
		await render(Harness, { load });
		await expect.poll(() => sceneEl()?.getAttribute("data-paused")).toBe("false");
		window.scrollTo(0, 2000);
		await expect.poll(() => sceneEl()?.getAttribute("data-paused")).toBe("true");
	});

	it("passes sceneProps to the scene", async () => {
		const load = loader();
		await render(Harness, { load, label: "Globe" });
		await expect.poll(() => sceneEl()?.getAttribute("aria-label")).toBe("Globe");
	});

	it("keeps the fallback when the chunk fails, and does not retry", async () => {
		const load = vi.fn(async () => {
			throw new Error("offline");
		});
		const ctl = $state({ allow: true });
		const screen = await render(Harness, { load, ctl });
		await expect
			.poll(() => screen.container.querySelector(".ca-scene-host")?.getAttribute("data-state"))
			.toBe("failed");
		await expect.element(screen.getByTestId("fallback")).toBeVisible();
		ctl.allow = false;
		flushSync();
		ctl.allow = true;
		flushSync();
		await frame();
		expect(load).toHaveBeenCalledTimes(1);
	});

	it("drops back to the fallback when the gate closes after the scene loaded", async () => {
		const load = loader();
		const screen = await render(Harness, { load });
		await expect.element(screen.getByTestId("scene")).toBeVisible();
		await screen.rerender({ load, allow: false });
		await expect.element(screen.getByTestId("fallback")).toBeVisible();
		expect(sceneEl()).toBeNull();
	});
});
