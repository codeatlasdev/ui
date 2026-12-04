import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { reducedMotion } from "../../stores/reduced-motion.svelte.js";
import KpiCard from "./KpiCard.svelte";

const value = (c: HTMLElement) => q(c, ".ca-kpi__value");
const text = (c: HTMLElement) => value(c).textContent?.trim();
const num = (c: HTMLElement) =>
	Number((q(c, ".ca-kpi__value > span[aria-hidden]").textContent ?? "").replace(/\D/g, ""));
// The count runs on requestAnimationFrame: a fake one owned before render is advanced by hand.
const fakeFrames = () =>
	vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
const base = { title: "Contacts", hint: "last 14 days" };

afterEach(async () => {
	vi.useRealTimers();
	await cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
	});
	reducedMotion.init();
});

describe("KpiCard counting (#991)", () => {
	it("a new value counts from the old one and lands on the new one", async () => {
		fakeFrames();
		const screen = await render(KpiCard, { ...base, value: 100, format: "number" });
		expect(text(screen.container)).toBe("100");
		await screen.rerender({ value: 200 });
		await tick();
		vi.advanceTimersByTime(100);
		await tick();
		const mid = num(screen.container);
		expect(mid).toBeGreaterThan(100);
		expect(mid).toBeLessThan(200);
		// A reader gets the end value at once, not the count.
		expect(q(screen.container, ".ca-kpi__value .ca-sr-only").textContent).toBe("200");
		vi.advanceTimersByTime(1000);
		await tick();
		expect(text(screen.container)).toBe("200");
		expect(screen.container.querySelector(".ca-kpi__value > span")).toBeNull();
		vi.useRealTimers();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the first render, animate=false and reduced motion jump straight to the value", async () => {
		fakeFrames();
		const off = await render(KpiCard, { ...base, value: 100, animate: false });
		await off.rerender({ value: 200 });
		await tick();
		expect(text(off.container)).toBe("200");
		off.unmount();

		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		reducedMotion.init();
		await vi.waitFor(() => expect(reducedMotion.value).toBe(true));
		const reduced = await render(KpiCard, { ...base, value: 100 });
		await reduced.rerender({ value: 200 });
		await tick();
		expect(text(reduced.container)).toBe("200");
	});

	it("counting keeps tabular numerals", async () => {
		const screen = await render(KpiCard, { ...base, value: 1 });
		expect(getComputedStyle(value(screen.container)).fontVariantNumeric).toContain("tabular-nums");
	});

	it("format writes number, percent points and currency in the locale", async () => {
		const n = await render(KpiCard, { ...base, value: 1280, format: "number" });
		expect(text(n.container)).toBe("1,280");
		const p = await render(KpiCard, { ...base, value: 18.4, format: "percent" });
		expect(text(p.container)).toBe("18.4%");
		const c = await render(KpiCard, {
			...base,
			value: 1234.5,
			format: "currency",
			currency: "USD",
		});
		expect(text(c.container)).toBe("$1,234.50");
		const brl = await render(KpiCard, { ...base, value: 1234.5, format: "currency" });
		expect(text(brl.container)).toMatch(/^R\$1,234\.50$/);
	});

	it("value=null reads No data in a card as tall as one with a number", async () => {
		const empty = await render(KpiCard, { ...base, value: null });
		expect(text(empty.container)).toBe("No data");
		const full = await render(KpiCard, { ...base, value: 0 });
		const h = (c: HTMLElement) => q(c, ".ca-kpi").getBoundingClientRect().height;
		expect(Math.abs(h(empty.container) - h(full.container))).toBeLessThanOrEqual(1);
		expect(await checkA11y(empty.container)).toHaveNoViolations();
	});
});

describe("KpiCard context (#991)", () => {
	it("dev builds warn once about a number with no hint and no trend", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		try {
			await render(KpiCard, { title: "Quiet", value: 1, hint: "" });
			await render(KpiCard, { title: "Has hint", value: 1, hint: "last week" });
			await render(KpiCard, { title: "Has trend", value: 1, trend: 2 });
			await render(KpiCard, { title: "Skeleton", value: 1, skeleton: true });
			expect(warn).not.toHaveBeenCalled();
			await render(KpiCard, { title: "Alone", value: 1 });
			await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
			expect(String(warn.mock.calls[0][0])).toContain('<KpiCard title="Alone">');
		} finally {
			warn.mockRestore();
		}
	});
});
