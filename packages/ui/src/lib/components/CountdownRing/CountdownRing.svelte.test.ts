import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { setLocale } from "../../i18n/index.js";
import CountdownRing from "./CountdownRing.svelte";

// Date and the interval are the clock; requestAnimationFrame and setTimeout stay real, because announce() uses them.
const clock = () => vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
const frame = () =>
	new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
const fraction = (c: HTMLElement) =>
	q(c, ".ca-countdown").style.getPropertyValue("--ca-cd-fraction");

/** Every announcement: each time the polite region goes from empty to a text (the same words twice count twice). */
function spy() {
	const heard: string[] = [];
	let last = "";
	const mo = new MutationObserver(() => {
		const text = document.querySelector('[data-ca-announcer="polite"]')?.textContent ?? "";
		if (text && text !== last) heard.push(text);
		last = text;
	});
	mo.observe(document.body, { subtree: true, childList: true, characterData: true });
	return { heard, stop: () => mo.disconnect() };
}

/** Advances in whole seconds, letting the live region settle between them. */
async function run(seconds: number) {
	for (let i = 0; i < seconds; i++) {
		await vi.advanceTimersByTimeAsync(1000);
		await frame();
	}
}

/** A text the previous test left in the shared region must not count as this test's announcement. */
const clearRegions = () => {
	for (const el of document.querySelectorAll("[data-ca-announcer]")) el.remove();
};

beforeEach(clearRegions);
afterEach(() => {
	clearRegions();
	vi.useRealTimers();
	setLocale("en");
});

describe("CountdownRing (#1125)", () => {
	it("is a named timer that shows m:ss, with no live region of its own", async () => {
		clock();
		const screen = await render(CountdownRing, { seconds: 120 });
		const timer = screen.getByRole("timer", { name: "Time left" });
		await expect.element(timer).toHaveTextContent("2:00");
		expect(timer.element().getAttribute("aria-live")).not.toBe("polite");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("ticks every 250 ms", async () => {
		clock();
		const screen = await render(CountdownRing, { seconds: 120 });
		expect(fraction(screen.container)).toBe("1.0000");
		await vi.advanceTimersByTimeAsync(249);
		expect(fraction(screen.container)).toBe("1.0000");
		await vi.advanceTimersByTimeAsync(1);
		expect(fraction(screen.container)).toBe("0.9979");
		await vi.advanceTimersByTimeAsync(750);
		await expect.element(screen.getByRole("timer")).toHaveTextContent("1:59");
	});

	it("takes the elapsed part from max: 30 of 120 is a quarter ring", async () => {
		clock();
		const screen = await render(CountdownRing, { seconds: 30, max: 120 });
		expect(fraction(screen.container)).toBe("0.2500");
		await expect.element(screen.getByRole("timer")).toHaveTextContent("0:30");
	});

	it("announces once at 10 s, and not on any other second", async () => {
		clock();
		const ears = spy();
		await render(CountdownRing, { seconds: 14 });
		await run(3);
		expect(ears.heard).toEqual([]);
		await run(1);
		await run(9);
		ears.stop();
		expect(ears.heard).toEqual(["10 seconds left"]);
	});

	it("announces every threshold, in the catalog's words", async () => {
		clock();
		setLocale("pt-BR");
		const ears = spy();
		await render(CountdownRing, { seconds: 31, announceAt: [30, 5], onexpire: () => {} });
		await run(31);
		ears.stop();
		expect(ears.heard).toEqual(["30 segundos restantes", "5 segundos restantes", "O tempo acabou"]);
	});

	it("is silent about a threshold it starts below", async () => {
		clock();
		const ears = spy();
		await render(CountdownRing, { seconds: 8 });
		await run(3);
		ears.stop();
		expect(ears.heard).toEqual([]);
	});

	it("calls onexpire exactly once and shows the expired state", async () => {
		clock();
		const onexpire = vi.fn();
		const screen = await render(CountdownRing, { seconds: 2, onexpire });
		await vi.advanceTimersByTimeAsync(1999);
		expect(onexpire).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		expect(onexpire).toHaveBeenCalledOnce();
		await vi.advanceTimersByTimeAsync(60_000);
		expect(onexpire).toHaveBeenCalledOnce();
		expect(q(screen.container, ".ca-countdown").dataset.state).toBe("expired");
		expect(fraction(screen.container)).toBe("0.0000");
		await expect.element(screen.getByRole("timer")).toHaveTextContent("Expired");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a new seconds value starts over and can expire again", async () => {
		clock();
		const onexpire = vi.fn();
		const screen = await render(CountdownRing, { seconds: 1, onexpire });
		await vi.advanceTimersByTimeAsync(1000);
		expect(onexpire).toHaveBeenCalledOnce();
		await screen.rerender({ seconds: 3, onexpire });
		await expect.element(screen.getByRole("timer")).toHaveTextContent("0:03");
		await vi.advanceTimersByTimeAsync(3000);
		expect(onexpire).toHaveBeenCalledTimes(2);
	});

	it("zero seconds is expired at once, once", async () => {
		clock();
		const onexpire = vi.fn();
		const screen = await render(CountdownRing, { seconds: 0, onexpire });
		expect(q(screen.container, ".ca-countdown").dataset.state).toBe("expired");
		await vi.advanceTimersByTimeAsync(1000);
		expect(onexpire).toHaveBeenCalledOnce();
	});

	it("marks the last seconds as urgent", async () => {
		clock();
		const screen = await render(CountdownRing, { seconds: 12 });
		expect(q(screen.container, ".ca-countdown").dataset.urgent).toBeUndefined();
		await vi.advanceTimersByTimeAsync(2000);
		expect(q(screen.container, ".ca-countdown").dataset.urgent).toBe("");
	});

	it("follows the locale", async () => {
		clock();
		setLocale("pt-BR");
		const screen = await render(CountdownRing, { seconds: 1 });
		await expect.element(screen.getByRole("timer", { name: "Tempo restante" })).toBeVisible();
		await vi.advanceTimersByTimeAsync(1000);
		await expect.element(screen.getByRole("timer")).toHaveTextContent("Expirado");
	});
});
