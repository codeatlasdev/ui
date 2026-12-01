import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { q } from "../../../../tests/dom";
import { pointer } from "../../../../tests/pointer";
import ActivityStrip from "./ActivityStrip.svelte";
import DiffBars from "./DiffBars.svelte";

// #1342: 24 hourly columns mirrored on an axis (a above, b below, one shared scale), focus by pointer,
// touch and arrows with the hour's count, a text summary, no echarts.
const hours = Array.from({ length: 24 }, (_, h) => ({
	label: `${String(h).padStart(2, "0")}h`,
	a: h === 3 ? 10 : h,
	b: h === 3 ? 5 : h % 2 ? 1 : undefined,
}));
const cols = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".ca-activity-strip__col")];
const bar = (col: HTMLElement, side: "a" | "b") =>
	col.querySelector<HTMLElement>(`.ca-activity-strip__bar--${side}`);
const plot = (c: HTMLElement) => q(c, "[role=slider]");

// Columns grow in on entry: measure them settled. The one test about the growth turns motion back on.
beforeEach(() => document.documentElement.style.setProperty("--ca-motion-scale", "0"));
afterEach(() => document.documentElement.style.removeProperty("--ca-motion-scale"));

describe("ActivityStrip (#1342)", () => {
	it("draws one column per item, a above the axis and b below, on one shared scale", async () => {
		const screen = await render(ActivityStrip, { data: hours, label: "Messages, last 24 hours" });
		const found = cols(screen.container);
		expect(found).toHaveLength(24);
		const axis = q(screen.container, ".ca-activity-strip__plot").getBoundingClientRect();
		const mid = axis.top + axis.height / 2;
		const a3 = bar(found[3], "a")?.getBoundingClientRect() as DOMRect;
		const b3 = bar(found[3], "b")?.getBoundingClientRect() as DOMRect;
		expect(a3.bottom).toBeCloseTo(mid, 0);
		expect(b3.top).toBeCloseTo(mid, 0);
		// Shared scale: a of 10 is twice b of 5, 20 is twice 10, and the largest value (23) fills its half.
		expect(a3.height).toBeCloseTo(b3.height * 2, 0);
		const a20 = bar(found[20], "a")?.getBoundingClientRect() as DOMRect;
		expect(a20.height).toBeCloseTo(a3.height * 2, 0);
		const a23 = bar(found[23], "a")?.getBoundingClientRect() as DOMRect;
		expect(a23.height).toBeCloseTo(axis.height / 2, 0);
		expect(bar(found[2], "b")).toBeNull();
	});

	it("the largest value of either side fills its half", async () => {
		const screen = await render(ActivityStrip, {
			data: [
				{ label: "x", a: 2, b: 8 },
				{ label: "y", a: 4 },
			],
			label: "Two",
		});
		const found = cols(screen.container);
		const axis = q(screen.container, ".ca-activity-strip__plot").getBoundingClientRect();
		const b = bar(found[0], "b")?.getBoundingClientRect() as DOMRect;
		expect(b.height).toBeCloseTo(axis.height / 2, 0);
		expect(bar(found[1], "a")?.getBoundingClientRect().height).toBeCloseTo(b.height / 2, 0);
	});

	it("b is drawn at half strength, a in full", async () => {
		const screen = await render(ActivityStrip, { data: hours, label: "Messages" });
		const found = cols(screen.container);
		const a = getComputedStyle(bar(found[3], "a") as HTMLElement);
		const b = getComputedStyle(bar(found[3], "b") as HTMLElement);
		expect(a.opacity).toBe("1");
		expect(b.opacity).toBe("0.5");
		expect(b.backgroundColor).toBe(a.backgroundColor);
	});

	it("is one slider: arrows walk the columns and the value text names the hour and counts", async () => {
		const screen = await render(ActivityStrip, {
			data: hours,
			label: "Messages",
			aLabel: "Received",
			bLabel: "Sent",
		});
		const slider = plot(screen.container);
		expect(slider.getAttribute("aria-label")).toBe("Messages");
		expect(slider.getAttribute("aria-valuemin")).toBe("0");
		expect(slider.getAttribute("aria-valuemax")).toBe("23");
		slider.focus();
		expect(slider.getAttribute("aria-valuenow")).toBe("0");
		await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
		expect(slider.getAttribute("aria-valuenow")).toBe("3");
		expect(slider.getAttribute("aria-valuetext")).toBe("03h: Received 10, Sent 5");
		await userEvent.keyboard("{ArrowLeft}");
		expect(slider.getAttribute("aria-valuetext")).toBe("02h: Received 2");
		await userEvent.keyboard("{End}");
		expect(slider.getAttribute("aria-valuenow")).toBe("23");
		await userEvent.keyboard("{ArrowRight}");
		expect(slider.getAttribute("aria-valuenow")).toBe("23");
		await userEvent.keyboard("{Home}");
		expect(slider.getAttribute("aria-valuenow")).toBe("0");
		expect(cols(screen.container)[0].hasAttribute("data-active")).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("pointer and touch focus a column and show its count; leaving clears it", async () => {
		const screen = await render(ActivityStrip, {
			data: hours,
			label: "Messages",
			aLabel: "In",
			bLabel: "Out",
		});
		const found = cols(screen.container);
		const caption = q(screen.container, ".ca-activity-strip__caption");
		expect(caption.textContent?.trim()).toBe("");
		pointer(found[3], "pointermove");
		flushSync();
		expect(caption.textContent).toContain("03h");
		expect(caption.textContent).toContain("10");
		expect(found[3].hasAttribute("data-active")).toBe(true);
		pointer(found[7], "pointermove");
		flushSync();
		expect(found[3].hasAttribute("data-active")).toBe(false);
		expect(found[7].hasAttribute("data-active")).toBe(true);
		pointer(plot(screen.container), "pointerleave");
		flushSync();
		expect(caption.textContent?.trim()).toBe("");
		pointer(found[5], "pointerdown");
		flushSync();
		expect(plot(screen.container).getAttribute("aria-valuenow")).toBe("5");
	});

	it("ticks label the chosen columns under the axis", async () => {
		const screen = await render(ActivityStrip, {
			data: hours,
			ticks: [0, 6, 12, 18],
			label: "Messages",
		});
		const ticks = [...screen.container.querySelectorAll(".ca-activity-strip__tick")];
		expect(ticks.map((t) => t.textContent)).toEqual(["00h", "06h", "12h", "18h"]);
		const first = ticks[0].getBoundingClientRect();
		const col = cols(screen.container)[0].getBoundingClientRect();
		expect(Math.abs(first.left + first.width / 2 - (col.left + col.width / 2))).toBeLessThan(
			first.width
		);
	});

	it("a text summary gives the totals and the peak to assistive technology", async () => {
		const screen = await render(ActivityStrip, {
			data: hours,
			label: "Messages",
			aLabel: "Received",
			bLabel: "Sent",
		});
		const summary = q(screen.container, ".ca-sr-only");
		expect(summary.textContent).toContain("Received: 283 in total");
		expect(summary.textContent).toContain("Sent: 16 in total");
		expect(summary.textContent).toContain("Highest at 23h: 24");
		expect(plot(screen.container).getAttribute("aria-describedby")).toBe(summary.id);
	});

	it("grows once on entry in 400 ms at most, and not at all under reduced motion", async () => {
		document.documentElement.style.removeProperty("--ca-motion-scale");
		const screen = await render(ActivityStrip, { data: hours, label: "Messages" });
		const a = getComputedStyle(bar(cols(screen.container)[3], "a") as HTMLElement);
		expect(Number.parseFloat(a.animationDuration)).toBeGreaterThan(0);
		expect(Number.parseFloat(a.animationDuration)).toBeLessThanOrEqual(0.4);
		document.documentElement.style.setProperty("--ca-motion-scale", "0");
		const still = await render(ActivityStrip, { data: hours, label: "Messages" });
		expect(
			getComputedStyle(bar(cols(still.container)[3], "a") as HTMLElement).animationDuration
		).toBe("0s");
	});

	it("fills its parent's height", async () => {
		const screen = await render(ActivityStrip, { data: hours, label: "Messages" });
		const host = document.createElement("div");
		host.style.cssText = "height:200px;width:480px";
		screen.container.append(host);
		host.append(q(screen.container, ".ca-activity-strip"));
		expect(host.firstElementChild?.getBoundingClientRect().height).toBe(200);
	});

	it("loading draws a skeleton and empty a dashed placeholder, each named", async () => {
		const loading = await render(ActivityStrip, { data: [], label: "Messages", loading: true });
		expect(q(loading.container, "[data-ca-chart-state]").dataset.caChartState).toBe("loading");
		expect(loading.container.querySelector("[role=slider]")).toBeNull();
		const empty = await render(ActivityStrip, {
			data: [],
			label: "Messages",
			emptyLabel: "No messages yet",
		});
		const state = q(empty.container, "[data-ca-chart-state]");
		expect(state.dataset.caChartState).toBe("empty");
		expect(state.getAttribute("aria-label")).toBe("No messages yet");
		expect(await checkA11y(empty.container)).toHaveNoViolations();
		expect(await checkA11y(loading.container)).toHaveNoViolations();
	});
});

describe("DiffBars (#1342)", () => {
	it("positive goes above the axis in success, negative below in error, both solid", async () => {
		const screen = await render(DiffBars, {
			data: [
				{ label: "Mon", value: 8 },
				{ label: "Tue", value: -4 },
				{ label: "Wed", value: 0 },
			],
			label: "Profit",
		});
		const found = cols(screen.container);
		const up = bar(found[0], "a") as HTMLElement;
		const down = bar(found[1], "b") as HTMLElement;
		expect(bar(found[0], "b")).toBeNull();
		expect(bar(found[1], "a")).toBeNull();
		expect(up.getBoundingClientRect().height).toBeCloseTo(
			down.getBoundingClientRect().height * 2,
			0
		);
		expect(getComputedStyle(down).opacity).toBe("1");
		expect(getComputedStyle(up).backgroundColor).not.toBe(getComputedStyle(down).backgroundColor);
		const slider = plot(screen.container);
		slider.focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(slider.getAttribute("aria-valuetext")).toBe("Tue: Negative 4");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
