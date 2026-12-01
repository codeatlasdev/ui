import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { SLOW_FLOW } from "../../../../tests/settled";
import { reducedMotion } from "../../stores/reduced-motion.svelte.js";
import Harness from "./VirtualListScroll.test.svelte";

const scroller = (c: Element) => c.querySelector("[role=region]") as HTMLElement;
const lis = (c: Element) => Array.from(c.querySelectorAll("li"));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const settle = async () => {
	for (let i = 0; i < 6; i++) await frame();
};
const rowOf = (c: Element, key: number) =>
	c.querySelector(`[data-key="${key}"]`) as HTMLElement | null;
const liOf = (c: Element, key: number) => rowOf(c, key)?.closest("li") as HTMLElement;
// Distance of a list item's top from the scroller's top edge.
const topIn = (c: Element, key: number) =>
	liOf(c, key).getBoundingClientRect().top - scroller(c).getBoundingClientRect().top;
const gap = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight;
const waitFor = (fn: () => boolean) => expect.poll(fn, { timeout: 30_000 }).toBe(true);

afterEach(async () => {
	vi.useRealTimers();
	await cdp().send("Emulation.setEmulatedMedia", {
		features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
	});
	reducedMotion.init();
});

describe("VirtualList scrollToKey (#667)", () => {
	it(
		"lands a row far outside the window on the top edge",
		async () => {
			const screen = await render(Harness, { props: { initial: 1000 } });
			await settle();
			expect(rowOf(screen.container, 100)).toBeNull();
			expect(await screen.component.scrollToKey(100)).toBe(true);
			expect(Math.abs(topIn(screen.container, 100))).toBeLessThanOrEqual(1);
			await settle();
			expect(Math.abs(topIn(screen.container, 100))).toBeLessThanOrEqual(1);
		},
		SLOW_FLOW
	);

	it(
		"centers a row when asked",
		async () => {
			const screen = await render(Harness, { props: { initial: 1000 } });
			await settle();
			await screen.component.scrollToKey(400, { align: "center" });
			await settle();
			const el = scroller(screen.container);
			const li = liOf(screen.container, 400);
			const mid =
				li.getBoundingClientRect().top - el.getBoundingClientRect().top + li.offsetHeight / 2;
			expect(Math.abs(mid - el.clientHeight / 2)).toBeLessThanOrEqual(2);
		},
		SLOW_FLOW
	);

	it(
		"aligns a row to the bottom edge with end",
		async () => {
			const screen = await render(Harness, { props: { initial: 1000 } });
			await settle();
			await screen.component.scrollToKey(300, { align: "end" });
			await settle();
			const el = scroller(screen.container);
			const li = liOf(screen.container, 300);
			const bottom = li.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
			expect(Math.abs(bottom - el.clientHeight)).toBeLessThanOrEqual(2);
		},
		SLOW_FLOW
	);

	it(
		"leaves a row that is already in view where it is with nearest",
		async () => {
			const screen = await render(Harness, { props: { initial: 1000 } });
			await settle();
			const el = scroller(screen.container);
			const before = el.scrollTop;
			await screen.component.scrollToKey(999, { align: "nearest" });
			await settle();
			expect(Math.abs(el.scrollTop - before)).toBeLessThanOrEqual(1);
		},
		SLOW_FLOW
	);

	it(
		"reaches a row above after a prepend, with no jump",
		async () => {
			const screen = await render(Harness, { props: { initial: 300 } });
			await settle();
			screen.component.prepend(50);
			await waitFor(() =>
				lis(screen.container).some((li) => li.getAttribute("aria-setsize") === "350")
			);
			await settle();
			expect(await screen.component.scrollToKey(-20)).toBe(true);
			expect(Math.abs(topIn(screen.container, -20))).toBeLessThanOrEqual(1);
			await settle();
			expect(Math.abs(topIn(screen.container, -20))).toBeLessThanOrEqual(1);
		},
		SLOW_FLOW
	);

	it(
		"resolves false for a key that is not in the list and does not scroll",
		async () => {
			const screen = await render(Harness, { props: { initial: 300 } });
			await settle();
			const el = scroller(screen.container);
			const before = el.scrollTop;
			expect(await screen.component.scrollToKey(99999)).toBe(false);
			expect(el.scrollTop).toBe(before);
		},
		SLOW_FLOW
	);

	it(
		"does not follow the tail back to the bottom after a jump up",
		async () => {
			const screen = await render(Harness, { props: { initial: 300 } });
			await settle();
			await screen.component.scrollToKey(50);
			screen.component.append(2);
			await settle();
			expect(Math.abs(topIn(screen.container, 50))).toBeLessThanOrEqual(1);
			expect(screen.component.isAtBottom()).toBe(false);
		},
		SLOW_FLOW
	);

	it(
		"a wheel turn during the jump hands the scroll back to the reader",
		async () => {
			const screen = await render(Harness, { props: { initial: 1000 } });
			await settle();
			const el = scroller(screen.container);
			const done = screen.component.scrollToKey(100);
			await frame();
			el.dispatchEvent(new WheelEvent("wheel", { deltaY: -10, bubbles: true }));
			el.scrollTop = 0;
			expect(await done).toBe(false);
			await settle();
			expect(el.scrollTop).toBeLessThan(50);
		},
		SLOW_FLOW
	);

	it(
		"sets data-ca-flash on the row with highlight, and clears it",
		async () => {
			vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
			const screen = await render(Harness, { props: { initial: 400 } });
			await settle();
			await screen.component.scrollToKey(100, { highlight: true });
			const li = liOf(screen.container, 100);
			expect(li.hasAttribute("data-ca-flash")).toBe(true);
			expect(liOf(screen.container, 101).hasAttribute("data-ca-flash")).toBe(false);
			vi.advanceTimersByTime(3000);
			await tick();
			expect(li.hasAttribute("data-ca-flash")).toBe(false);
			vi.useRealTimers();
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		},
		SLOW_FLOW
	);

	it(
		"does not flash a row unless highlight is asked for",
		async () => {
			const screen = await render(Harness, { props: { initial: 400 } });
			await settle();
			await screen.component.scrollToKey(100);
			expect(screen.container.querySelector("[data-ca-flash]")).toBeNull();
		},
		SLOW_FLOW
	);

	it(
		"moves over several frames when smooth, and at once under reduced motion",
		async () => {
			const screen = await render(Harness, { props: { initial: 400, follow: false } });
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = 0;
			await settle();
			const done = screen.component.scrollToKey(380, { smooth: true });
			await frame();
			await frame();
			const mid = el.scrollTop;
			await done;
			const end = el.scrollTop;
			expect(mid).toBeGreaterThan(0);
			expect(mid).toBeLessThan(end - 100);

			await cdp().send("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-reduced-motion", value: "reduce" }],
			});
			reducedMotion.init();
			el.scrollTop = 0;
			await settle();
			void screen.component.scrollToKey(380, { smooth: true });
			await frame();
			expect(el.scrollTop).toBeGreaterThan(end - 100);
		},
		SLOW_FLOW
	);
});

describe("VirtualList scrollToBottom, onatbottomchange, onrangechange (#667)", () => {
	it(
		"reports leaving the bottom and returning to it, once each",
		async () => {
			const onatbottomchange = vi.fn();
			const screen = await render(Harness, { props: { initial: 500, onatbottomchange } });
			await settle();
			expect(onatbottomchange).not.toHaveBeenCalled();
			const el = scroller(screen.container);
			el.scrollTop = 0;
			await waitFor(() => onatbottomchange.mock.calls.length === 1);
			el.scrollTop = 1000;
			await settle();
			expect(onatbottomchange).toHaveBeenCalledTimes(1);
			await screen.component.scrollToBottom();
			await waitFor(() => onatbottomchange.mock.calls.length === 2);
			expect(onatbottomchange.mock.calls).toEqual([[false], [true]]);
		},
		SLOW_FLOW
	);

	it(
		"reports a new row below a reader who is not following as leaving the bottom",
		async () => {
			const onatbottomchange = vi.fn();
			const screen = await render(Harness, {
				props: { initial: 100, follow: false, onatbottomchange },
			});
			await settle();
			scroller(screen.container).scrollTop = scroller(screen.container).scrollHeight;
			await settle();
			onatbottomchange.mockClear();
			screen.component.append(3);
			await waitFor(() => onatbottomchange.mock.calls.length === 1);
			expect(onatbottomchange).toHaveBeenLastCalledWith(false);
			expect(screen.component.isAtBottom()).toBe(false);
		},
		SLOW_FLOW
	);

	it(
		"defers the reports to the next frame instead of the scroll handler",
		async () => {
			const onatbottomchange = vi.fn();
			const onrangechange = vi.fn();
			const screen = await render(Harness, {
				props: { initial: 500, onatbottomchange, onrangechange },
			});
			await settle();
			onatbottomchange.mockClear();
			onrangechange.mockClear();
			const el = scroller(screen.container);
			el.scrollTop = 0;
			el.dispatchEvent(new Event("scroll"));
			await tick();
			expect(onatbottomchange).not.toHaveBeenCalled();
			expect(onrangechange).not.toHaveBeenCalled();
			await waitFor(() => onrangechange.mock.calls.length > 0);
			await settle();
			expect(onatbottomchange).toHaveBeenCalledTimes(1);
			expect(onatbottomchange).toHaveBeenCalledWith(false);
		},
		SLOW_FLOW
	);

	it(
		"onrangechange gives the first and last row in view",
		async () => {
			const onrangechange = vi.fn();
			const screen = await render(Harness, { props: { initial: 800, onrangechange } });
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = 6000;
			await settle();
			await settle();
			const box = el.getBoundingClientRect();
			const seen = lis(screen.container)
				.filter((li) => {
					const r = li.getBoundingClientRect();
					return r.bottom > box.top + 0.5 && r.top < box.bottom - 0.5;
				})
				.map((li) => Number(li.querySelector<HTMLElement>("[data-key]")?.dataset.key) - 1);
			const [{ first, last }] = onrangechange.mock.calls.at(-1) as [
				{ first: number; last: number },
			];
			expect(first).toBe(Math.min(...seen));
			expect(last).toBe(Math.max(...seen));
		},
		SLOW_FLOW
	);

	it(
		"scrollToBottom returns a reader who is not following to the end",
		async () => {
			const screen = await render(Harness, { props: { initial: 600, follow: false } });
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = 500;
			await settle();
			await screen.component.scrollToBottom();
			await settle();
			expect(gap(el)).toBeLessThan(2);
			expect(screen.component.isAtBottom()).toBe(true);
		},
		SLOW_FLOW
	);

	it(
		"scrollToBottom hands the tail back to follow",
		async () => {
			const screen = await render(Harness, { props: { initial: 600 } });
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = 500;
			await settle();
			await screen.component.scrollToBottom();
			screen.component.append(3);
			await settle();
			expect(gap(el)).toBeLessThan(2);
		},
		SLOW_FLOW
	);
});

describe("VirtualList separators (#667)", () => {
	it("draws a separator before the first row of each group, inside its row", async () => {
		const screen = await render(Harness, { props: { initial: 40, days: true } });
		await settle();
		const seps = Array.from(screen.container.querySelectorAll<HTMLElement>("li [data-sep]"));
		expect(seps.length).toBeGreaterThan(0);
		for (const s of seps) {
			const group = Number(s.dataset.sep);
			const row = s.closest("li")?.querySelector<HTMLElement>("[data-key]");
			expect(Number(row?.dataset.key)).toBe(Math.max(1, group * 10));
		}
		expect(rowOf(screen.container, 40)).not.toBeNull();
		expect(liOf(screen.container, 40).querySelector("[data-sep]")).not.toBeNull();
		expect(liOf(screen.container, 38).querySelector("[data-sep]")).toBeNull();
	});

	it("counts only rows in aria-setsize and aria-posinset", async () => {
		const screen = await render(Harness, { props: { initial: 40, days: true } });
		await settle();
		for (const li of lis(screen.container)) {
			expect(li.getAttribute("aria-setsize")).toBe("40");
			const id = Number(li.querySelector<HTMLElement>("[data-key]")?.dataset.key);
			expect(li.getAttribute("aria-posinset")).toBe(String(id));
		}
	});

	it(
		"a row's height includes its separator, so a jump still lands on it",
		async () => {
			const screen = await render(Harness, { props: { initial: 300, days: true } });
			await settle();
			await screen.component.scrollToKey(110);
			await settle();
			expect(Math.abs(topIn(screen.container, 110))).toBeLessThanOrEqual(1);
			expect(liOf(screen.container, 110).querySelector("[data-sep]")).not.toBeNull();
		},
		SLOW_FLOW
	);

	it(
		"pins the group's separator at the top once its own has scrolled away",
		async () => {
			const screen = await render(Harness, { props: { initial: 300, days: true, sticky: true } });
			await settle();
			await screen.component.scrollToKey(150);
			await settle();
			const sticky = () => screen.container.querySelector<HTMLElement>(".ca-virtual-list__sticky");
			// The row starts the group: its own separator is in view, nothing is pinned.
			expect(sticky()).toBeNull();
			await screen.component.scrollToKey(153);
			await settle();
			const pinned = sticky();
			expect(pinned).not.toBeNull();
			expect(pinned?.getAttribute("aria-hidden")).toBe("true");
			expect(pinned?.querySelector("[data-sep]")?.getAttribute("data-sep")).toBe("15");
			const box = scroller(screen.container).getBoundingClientRect();
			const sep = (pinned as HTMLElement)
				.querySelector("[data-sep]")
				?.getBoundingClientRect() as DOMRect;
			expect(Math.abs(sep.top - box.top)).toBeLessThanOrEqual(1);
			// The jumped-to row sits right under the pin, not behind it.
			expect(
				Math.abs(liOf(screen.container, 153).getBoundingClientRect().top - sep.bottom)
			).toBeLessThanOrEqual(1);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		},
		SLOW_FLOW
	);

	it(
		"pins nothing without stickySeparators",
		async () => {
			const screen = await render(Harness, { props: { initial: 300, days: true } });
			await settle();
			await screen.component.scrollToKey(153);
			await settle();
			expect(screen.container.querySelector(".ca-virtual-list__sticky")).toBeNull();
		},
		SLOW_FLOW
	);
});

describe("VirtualList inside a flex column (#667)", () => {
	it("height 100% gives way to a sibling instead of overflowing the column", async () => {
		const screen = await render(Harness, { props: { initial: 200, height: "100%" } });
		const host = screen.container as HTMLElement;
		host.style.cssText = "display:flex;flex-direction:column;height:300px;width:300px";
		const header = document.createElement("div");
		header.style.cssText = "flex:none;height:50px";
		host.prepend(header);
		await settle();
		const root = host.querySelector(".ca-virtual-list") as HTMLElement;
		expect(root.getBoundingClientRect().height).toBeCloseTo(250, 0);
		expect(scroller(host).scrollHeight).toBeGreaterThan(scroller(host).clientHeight);
	});
});
