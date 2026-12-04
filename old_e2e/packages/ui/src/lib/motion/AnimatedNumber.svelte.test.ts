import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import { q } from "../../../tests/dom";
import AnimatedNumber from "./AnimatedNumber.svelte";
import { liveFlash } from "./index.js";
import { frames, reduce } from "./motion-test-utils.js";

// #1099: a number counts to its value in 700 ms and lands exactly on it, a reader hears only the final
// value, a changed value flashes for 1.2 s, and reduced motion writes the final value at once.
const fakeFrames = () =>
	vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
const root = (c: HTMLElement) => q(c, ".ca-animated-number");
const text = (c: HTMLElement) => root(c).textContent?.trim();
const shown = (c: HTMLElement) =>
	Number(q(c, ".ca-animated-number > span[aria-hidden]").textContent);

afterEach(async () => {
	vi.useRealTimers();
	await reduce(false);
});

describe("AnimatedNumber (#1099)", () => {
	it("0 to 1000 takes 700 ms and ends exactly on 1000", async () => {
		fakeFrames();
		const screen = await render(AnimatedNumber, { value: 0 });
		await screen.rerender({ value: 1000 });
		await tick();
		vi.advanceTimersByTime(350);
		await tick();
		expect(shown(screen.container)).toBeGreaterThan(500);
		expect(shown(screen.container)).toBeLessThan(1000);
		// The ease-out is within half a unit of 1000 before the end: the count is still running.
		vi.advanceTimersByTime(340);
		await tick();
		expect(
			screen.container.querySelector(".ca-animated-number > span[aria-hidden]")
		).not.toBeNull();
		vi.advanceTimersByTime(40);
		await tick();
		expect(text(screen.container)).toBe("1000");
		expect(screen.container.querySelector(".ca-animated-number > span")).toBeNull();
	});

	it("a reader gets the final value, never the count", async () => {
		fakeFrames();
		const screen = await render(AnimatedNumber, { value: 10 });
		await screen.rerender({ value: 500 });
		await tick();
		vi.advanceTimersByTime(200);
		await tick();
		expect(q(screen.container, ".ca-animated-number > span[aria-hidden]")).toBeTruthy();
		expect(q(screen.container, ".ca-animated-number .ca-sr-only").textContent).toBe("500");
		vi.useRealTimers();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("from counts up on mount; without it the first render is the value", async () => {
		fakeFrames();
		const up = await render(AnimatedNumber, { value: 100, from: 0 });
		await tick();
		vi.advanceTimersByTime(100);
		await tick();
		expect(shown(up.container)).toBeLessThan(100);
		up.unmount();
		const still = await render(AnimatedNumber, { value: 100 });
		expect(text(still.container)).toBe("100");
	});

	it("format writes the number in the locale, or through a function", async () => {
		const n = await render(AnimatedNumber, { value: 1280, format: "number" });
		expect(text(n.container)).toBe("1,280");
		const f = await render(AnimatedNumber, { value: 3, format: (v: number) => `${v} pts` });
		expect(text(f.container)).toBe("3 pts");
	});

	it("reduced motion shows the final value at once", async () => {
		fakeFrames();
		await reduce(true);
		const screen = await render(AnimatedNumber, { value: 0, from: 0 });
		await screen.rerender({ value: 1000 });
		await tick();
		expect(text(screen.container)).toBe("1000");
		expect(screen.container.querySelector(".ca-animated-number > span")).toBeNull();
	});

	it("keeps tabular numerals", async () => {
		const screen = await render(AnimatedNumber, { value: 1 });
		expect(getComputedStyle(root(screen.container)).fontVariantNumeric).toContain("tabular-nums");
	});

	it("flash plays the 1.2 s flash on a change, and only when asked", async () => {
		const on = await render(AnimatedNumber, { value: 1, flash: true });
		await on.rerender({ value: 2 });
		await tick();
		const a = root(on.container).getAnimations()[0];
		expect((a?.effect as KeyframeEffect | undefined)?.getTiming().duration).toBe(1200);
		on.unmount();
		const off = await render(AnimatedNumber, { value: 1 });
		await off.rerender({ value: 2 });
		await tick();
		expect(root(off.container).getAnimations()).toHaveLength(0);
	});
});

describe("liveFlash (#1099)", () => {
	const mount = () => {
		const el = document.createElement("td");
		document.body.append(el);
		return el;
	};
	afterEach(() => {
		document.body.innerHTML = "";
	});

	it("a changed value flashes for 1.2 s and marks the element meanwhile", async () => {
		const el = mount();
		const action = liveFlash(el, 1);
		expect(el.getAnimations()).toHaveLength(0);
		action.update(2);
		const a = el.getAnimations()[0] as Animation;
		expect((a.effect as KeyframeEffect).getTiming().duration).toBe(1200);
		expect(el.hasAttribute("data-ca-flash")).toBe(true);
		a.finish();
		await frames();
		expect(el.hasAttribute("data-ca-flash")).toBe(false);
	});

	it("the same value, a first value and undefined do not flash", () => {
		const el = mount();
		const action = liveFlash(el);
		action.update(1);
		action.update(1);
		action.update(undefined);
		expect(el.getAnimations()).toHaveLength(0);
	});

	it("does not flash under reduced motion", async () => {
		await reduce(true);
		const el = mount();
		const action = liveFlash(el, 1);
		action.update(2);
		expect(el.getAnimations()).toHaveLength(0);
		expect(el.hasAttribute("data-ca-flash")).toBe(false);
	});

	it("destroy stops a flash in flight", () => {
		const el = mount();
		const action = liveFlash(el, 1);
		action.update(2);
		action.destroy();
		expect(el.getAnimations()).toHaveLength(0);
	});
});
