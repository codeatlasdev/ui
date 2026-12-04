import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import RangeHarness from "./RangeHarness.test.svelte";
import RangeHistogram from "./RangeHistogram.svelte";

// #1219: a two-handle range over a histogram: touch, pointer and keys, start <= end, a playhead.
const values = Array.from({ length: 24 }, (_, i) => (i % 6) + 1);
const bars = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".ca-range-histogram__bar")];
const now = (el: Element) => el.getAttribute("aria-valuenow");

afterEach(() => document.documentElement.style.removeProperty("--ca-motion-scale"));

describe("RangeHistogram (#1219)", () => {
	it("two sliders carry the bar index in aria-valuenow, min and max", async () => {
		const screen = await render(RangeHistogram, { values, start: 4, end: 15, label: "Duration" });
		const [lo, hi] = screen.getByRole("slider").elements();
		expect([now(lo), lo.getAttribute("aria-valuemin"), lo.getAttribute("aria-valuemax")]).toEqual([
			"4",
			"0",
			"23",
		]);
		expect([now(hi), hi.getAttribute("aria-valuemin"), hi.getAttribute("aria-valuemax")]).toEqual([
			"15",
			"0",
			"23",
		]);
		expect(lo.getAttribute("aria-label")).toContain("Duration");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("arrow keys move a handle one bar, and the binding and onchange follow", async () => {
		const onchange = vi.fn();
		const screen = await render(RangeHarness, { values, start: 4, end: 15, onchange });
		const [lo, hi] = screen.getByRole("slider").elements();
		lo.focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(now(lo)).toBe("5");
		hi.focus();
		await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
		expect(now(hi)).toBe("13");
		await expect.element(screen.getByTestId("bound")).toHaveTextContent("5-13");
		expect(onchange).toHaveBeenLastCalledWith({ start: 5, end: 13 });
		lo.focus();
		await userEvent.keyboard("{PageUp}");
		expect(now(lo)).toBe("13");
		await userEvent.keyboard("{Home}");
		expect(now(lo)).toBe("0");
	});

	it("start never passes end: a handle pushed across stops against the other", async () => {
		const screen = await render(RangeHarness, { values, start: 4, end: 15 });
		const [lo, hi] = screen.getByRole("slider").elements();
		lo.focus();
		await userEvent.keyboard("{End}");
		expect([now(lo), now(hi)]).toEqual(["15", "15"]);
		expect(document.activeElement).toBe(lo);
		hi.focus();
		await userEvent.keyboard("{Home}");
		expect([now(lo), now(hi)]).toEqual(["15", "15"]);
		await expect.element(screen.getByTestId("bound")).toHaveTextContent("15-15");
	});

	it("a start above end in the props is held at end", async () => {
		const screen = await render(RangeHistogram, { values, start: 20, end: 10, label: "Duration" });
		const [lo, hi] = screen.getByRole("slider").elements();
		expect(Number(now(lo))).toBeLessThanOrEqual(Number(now(hi)));
	});

	it("each handle sits on the centre of its bar", async () => {
		const screen = await render(RangeHistogram, { values, start: 3, end: 20, label: "Duration" });
		const found = bars(screen.container);
		const [lo, hi] = screen.getByRole("slider").elements();
		const centre = (el: Element) => {
			const r = el.getBoundingClientRect();
			return r.left + r.width / 2;
		};
		expect(centre(lo)).toBeCloseTo(centre(found[3]), 0);
		expect(centre(hi)).toBeCloseTo(centre(found[20]), 0);
	});

	it("dragging on the strip takes the nearest handle at 390 px; the strip does not scroll the page", async () => {
		await page.viewport(390, 780);
		const screen = await render(RangeHarness, { values, start: 4, end: 15 });
		const root = q(screen.container, ".ca-range-histogram__slider");
		expect(getComputedStyle(root).touchAction).toBe("none");
		const found = bars(screen.container);
		const box = root.getBoundingClientRect();
		const at = (i: number) => {
			const r = found[i].getBoundingClientRect();
			return { x: r.left + r.width / 2 - box.left, y: box.height / 3 };
		};
		await userEvent.dragAndDrop(root, root, { sourcePosition: at(14), targetPosition: at(19) });
		const [lo, hi] = screen.getByRole("slider").elements();
		expect(now(lo)).toBe("4");
		expect(now(hi)).toBe("19");
	});

	it("selected bars are marked and the others are dimmed", async () => {
		const screen = await render(RangeHistogram, { values, start: 4, end: 15, label: "Duration" });
		const found = bars(screen.container);
		const selected = found.map((b) => b.hasAttribute("data-selected"));
		expect(selected.filter(Boolean)).toHaveLength(12);
		expect(selected[3]).toBe(false);
		expect(selected[4]).toBe(true);
		expect(selected[15]).toBe(true);
		expect(selected[16]).toBe(false);
		expect(getComputedStyle(found[4]).opacity).not.toBe(getComputedStyle(found[3]).opacity);
	});

	it("with playing, the bars up to the playhead get the played state; paused only marks the playhead", async () => {
		const playing = await render(RangeHistogram, {
			values,
			start: 0,
			end: 23,
			playhead: 5,
			playing: true,
			label: "Audio",
		});
		const played = bars(playing.container).map((b) =>
			b.classList.contains("ca-range-histogram__bar--played")
		);
		expect(played.indexOf(false)).toBe(6);
		expect(played.filter(Boolean)).toHaveLength(6);
		const paused = await render(RangeHistogram, {
			values,
			start: 0,
			end: 23,
			playhead: 5,
			label: "Audio",
		});
		expect(
			bars(paused.container).some((b) => b.classList.contains("ca-range-histogram__bar--played"))
		).toBe(false);
		const mark = q(paused.container, ".ca-range-histogram__playhead").getBoundingClientRect();
		const bar5 = bars(paused.container)[5].getBoundingClientRect();
		expect(mark.left + mark.width / 2).toBeCloseTo(bar5.left + bar5.width / 2, 0);
	});

	it("the colour transition is off when motion is reduced", async () => {
		const screen = await render(RangeHistogram, {
			values,
			start: 0,
			end: 23,
			playhead: 5,
			playing: true,
			label: "Audio",
		});
		const bar = bars(screen.container)[2];
		expect(Number.parseFloat(getComputedStyle(bar).transitionDuration)).toBeGreaterThan(0);
		document.documentElement.style.setProperty("--ca-motion-scale", "0");
		expect(getComputedStyle(bar).transitionDuration).toBe("0s");
	});

	it("a text summary gives the selection and its total", async () => {
		const screen = await render(RangeHistogram, { values, start: 0, end: 5, label: "Duration" });
		expect(q(screen.container, ".ca-sr-only").textContent).toBe(
			"Bars 1 to 6 of 24 selected, 21 in total"
		);
	});
});
