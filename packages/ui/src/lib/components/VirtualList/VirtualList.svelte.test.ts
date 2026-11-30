import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { SLOW_FLOW } from "../../../../tests/settled";
import Harness from "./VirtualList.test.svelte";

const scroller = (c: Element) => c.querySelector("[role=region]") as HTMLElement;
const lis = (c: Element) => Array.from(c.querySelectorAll("li"));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const settle = async () => {
	for (let i = 0; i < 4; i++) await frame();
};
const rowOf = (c: Element, key: number) =>
	c.querySelector(`[data-key="${key}"]`) as HTMLElement | null;
const keys = (c: Element) =>
	lis(c).map((li) => Number((li.querySelector("[data-key]") as HTMLElement).dataset.key));
// Awaits the condition with Vitest's poll (its timeout is the test's, not a fixed 3s that a starved
// machine outruns), never a retry of the assertion that follows.
const waitFor = (fn: () => boolean) => expect.poll(fn, { timeout: 30_000 }).toBe(true);
const top = (el: HTMLElement) => el.getBoundingClientRect().top;
// Resolves once the scroll offset holds for three frames in a row: a smooth scroll has come to rest.
const still = async (el: HTMLElement) => {
	let last = Number.NaN;
	let same = 0;
	while (same < 3) {
		await frame();
		same = el.scrollTop === last ? same + 1 : 0;
		last = el.scrollTop;
	}
};

afterEach(() => {
	vi.useRealTimers();
});

describe("VirtualList", () => {
	it("renders a named, focusable region with a list inside", async () => {
		const screen = await render(Harness, { props: { initial: 5 } });
		const region = screen.getByRole("region", { name: "Messages" });
		await expect.element(region).toBeVisible();
		expect(scroller(screen.container).getAttribute("tabindex")).toBe("0");
		expect(screen.container.querySelectorAll("ul").length).toBe(1);
		expect(lis(screen.container).length).toBe(5);
	});

	it("keeps only a window of rows in the DOM for 1000 items", async () => {
		const screen = await render(Harness, { props: { initial: 1000 } });
		await settle();
		const n = lis(screen.container).length;
		expect(n).toBeGreaterThan(0);
		expect(n).toBeLessThan(60);
	});

	it(
		"starts at the bottom and renders other rows when scrolling",
		async () => {
			const screen = await render(Harness, { props: { initial: 1000 } });
			await settle();
			const el = scroller(screen.container);
			expect(el.scrollHeight - el.scrollTop - el.clientHeight).toBeLessThan(2);
			expect(rowOf(screen.container, 1000)).not.toBeNull();
			expect(rowOf(screen.container, 500)).toBeNull();
			el.scrollTop = el.scrollHeight / 2;
			await waitFor(
				() =>
					rowOf(screen.container, 500) !== null ||
					keys(screen.container).some((k) => k > 400 && k < 600)
			);
			expect(rowOf(screen.container, 1000)).toBeNull();
			expect(lis(screen.container).length).toBeLessThan(60);
		},
		SLOW_FLOW
	);

	it("sets aria-setsize and aria-posinset on every row", async () => {
		const screen = await render(Harness, { props: { initial: 200 } });
		await settle();
		for (const li of lis(screen.container)) {
			expect(li.getAttribute("aria-setsize")).toBe("200");
			const key = Number((li.querySelector("[data-key]") as HTMLElement).dataset.key);
			expect(li.getAttribute("aria-posinset")).toBe(String(key));
		}
	});

	it(
		"keeps the first visible row at the same y when older rows are prepended",
		async () => {
			const screen = await render(Harness, { props: { initial: 300 } });
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = 4000;
			await settle();
			const box = el.getBoundingClientRect();
			const anchor = lis(screen.container)
				.map((li) => li.querySelector("[data-key]") as HTMLElement)
				.find((n) => n.getBoundingClientRect().top >= box.top + 1) as HTMLElement;
			const key = Number(anchor.dataset.key);
			const before = top(anchor);
			screen.component.prepend(20);
			await waitFor(() =>
				lis(screen.container).some((li) => li.getAttribute("aria-setsize") === "320")
			);
			await settle();
			const moved = rowOf(screen.container, key) as HTMLElement;
			expect(moved).not.toBeNull();
			expect(Math.abs(top(moved) - before)).toBeLessThanOrEqual(1);
		},
		SLOW_FLOW
	);

	it(
		"keeps the anchor in place across several consecutive prepends",
		async () => {
			const screen = await render(Harness, { props: { initial: 300 } });
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = 3000;
			await settle();
			const anchor = rowOf(screen.container, keys(screen.container)[8]) as HTMLElement;
			const key = Number(anchor.dataset.key);
			const before = top(anchor);
			for (const total of [310, 330, 335]) {
				screen.component.prepend(total === 310 ? 10 : total === 330 ? 20 : 5);
				await waitFor(() =>
					lis(screen.container).some((li) => li.getAttribute("aria-setsize") === String(total))
				);
				await settle();
				expect(
					Math.abs(top(rowOf(screen.container, key) as HTMLElement) - before)
				).toBeLessThanOrEqual(1);
			}
		},
		SLOW_FLOW
	);

	it("a scroll while the anchor restore is queued wins over the late restore (#544)", async () => {
		const screen = await render(Harness, { props: { initial: 300 } });
		await settle();
		const el = scroller(screen.container);
		el.scrollTop = 4000;
		await settle();

		// A starved machine runs the restore frame after the user's next scroll. Park the frames the
		// prepend queues, scroll like the user, then release them in order.
		const real = window.requestAnimationFrame;
		const parked: FrameRequestCallback[] = [];
		window.requestAnimationFrame = (cb) => parked.push(cb);
		try {
			screen.component.prepend(20);
			await tick();
			el.scrollTop = 0;
			await tick();
		} finally {
			window.requestAnimationFrame = real;
		}
		expect(parked.length).toBeGreaterThan(0);
		for (const cb of parked) cb(performance.now());
		await settle();
		// The bug dragged the list back to the anchor ~1000px down; row re-measuring moves it a few px.
		expect(el.scrollTop).toBeLessThan(100);
	});

	it(
		"calls onloadmore once near the top, not again until items change",
		async () => {
			const onloadmore = vi.fn();
			const screen = await render(Harness, { props: { initial: 200, hasMore: true, onloadmore } });
			await settle();
			const el = scroller(screen.container);
			expect(onloadmore).not.toHaveBeenCalled();
			el.scrollTop = 0;
			await waitFor(() => onloadmore.mock.calls.length > 0);
			el.scrollTop = 2;
			await settle();
			expect(onloadmore).toHaveBeenCalledTimes(1);
		},
		SLOW_FLOW
	);

	it(
		"asks for the next page once rows arrive and the user is still at the top",
		async () => {
			const onloadmore = vi.fn();
			const screen = await render(Harness, { props: { initial: 200, hasMore: true, onloadmore } });
			await settle();
			scroller(screen.container).scrollTop = 0;
			await waitFor(() => onloadmore.mock.calls.length === 1);
			screen.component.prepend(20);
			await waitFor(() =>
				lis(screen.container).some((li) => li.getAttribute("aria-setsize") === "220")
			);
			// The anchor keeps the user off the top after a prepend: scroll back to it for page two.
			scroller(screen.container).scrollTop = 0;
			await waitFor(() => onloadmore.mock.calls.length === 2);
		},
		SLOW_FLOW
	);

	it("does not call onloadmore while loadingMore or without hasMore", async () => {
		const loading = vi.fn();
		const a = await render(Harness, {
			props: { initial: 200, hasMore: true, loadingMore: true, onloadmore: loading },
		});
		await settle();
		scroller(a.container).scrollTop = 0;
		await settle();
		expect(loading).not.toHaveBeenCalled();

		const none = vi.fn();
		const b = await render(Harness, { props: { initial: 200, hasMore: false, onloadmore: none } });
		await settle();
		scroller(b.container).scrollTop = 0;
		await settle();
		expect(none).not.toHaveBeenCalled();
	});

	it("exposes a Load older button while hasMore that triggers onloadmore", async () => {
		const onloadmore = vi.fn();
		const screen = await render(Harness, { props: { initial: 50, hasMore: true, onloadmore } });
		await settle();
		// The button is the first thing in the content: it is reached by scrolling to the top.
		scroller(screen.container).scrollTop = 0;
		await settle();
		onloadmore.mockClear();
		const btn = screen.getByRole("button", { name: "Load older messages" });
		await btn.click();
		expect(onloadmore).toHaveBeenCalledTimes(1);

		const none = await render(Harness, { props: { initial: 5, hasMore: false } });
		expect(none.container.querySelector(".ca-virtual-list__older")).toBeNull();
	});

	// #1067: the threshold starts a load while a pointer or a test is on its way to the button. Swapping the button
	// for a text node then detached the click target and dropped focus: the same node now turns busy and back.
	it("keeps the same button, busy and focused, while loadingMore", async () => {
		const onloadmore = vi.fn();
		const screen = await render(Harness, { props: { initial: 50, hasMore: true, onloadmore } });
		await settle();
		const btn = screen.container.querySelector(".ca-virtual-list__older") as HTMLButtonElement;
		btn.focus();
		onloadmore.mockClear();
		await screen.rerender({ loadingMore: true });
		await settle();
		const busy = screen.container.querySelector(".ca-virtual-list__older");
		expect(busy, "the button node survives the load").toBe(btn);
		expect(btn.getAttribute("aria-busy")).toBe("true");
		expect(btn.getAttribute("aria-disabled")).toBe("true");
		expect(btn.classList.contains("ca-virtual-list__loading")).toBe(true);
		expect(btn.textContent).toContain("Loading older messages…");
		expect(document.activeElement).toBe(btn);
		btn.click();
		expect(onloadmore).not.toHaveBeenCalled();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.rerender({ loadingMore: false });
		await settle();
		expect(screen.container.querySelector(".ca-virtual-list__older")).toBe(btn);
		expect(btn.hasAttribute("aria-busy")).toBe(false);
		expect(btn.textContent?.trim()).toBe("Load older messages");
	});

	it(
		"follows appended rows only while the user is at the bottom",
		async () => {
			const screen = await render(Harness, { props: { initial: 100 } });
			await settle();
			const el = scroller(screen.container);
			const gap = () => el.scrollHeight - el.scrollTop - el.clientHeight;
			expect(gap()).toBeLessThan(2);
			screen.component.append(5);
			await waitFor(() =>
				lis(screen.container).some((li) => li.getAttribute("aria-setsize") === "105")
			);
			await settle();
			expect(gap()).toBeLessThan(2);
			expect(rowOf(screen.container, 105)).not.toBeNull();

			el.scrollTop = 1000;
			await settle();
			const keep = el.scrollTop;
			screen.component.append(5);
			await waitFor(() =>
				lis(screen.container).some((li) => li.getAttribute("aria-setsize") === "110")
			);
			await settle();
			expect(Math.abs(el.scrollTop - keep)).toBeLessThanOrEqual(1);
			expect(gap()).toBeGreaterThan(100);
		},
		SLOW_FLOW
	);

	it(
		"never follows when follow is false",
		async () => {
			const screen = await render(Harness, { props: { initial: 100, follow: false } });
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = el.scrollHeight;
			await settle();
			const keep = el.scrollTop;
			screen.component.append(5);
			await waitFor(() =>
				lis(screen.container).some((li) => li.getAttribute("aria-setsize") === "105")
			);
			await settle();
			expect(Math.abs(el.scrollTop - keep)).toBeLessThanOrEqual(1);
		},
		SLOW_FLOW
	);

	it(
		"announces appended rows once, politely, and prepends not at all",
		async () => {
			const announcer = () =>
				document.querySelector('[data-ca-announcer="polite"]')?.textContent ?? "";
			// The announcement is a 600 ms debounce on a plain setTimeout: a fake clock installed BEFORE
			// render proves "a prepend is never announced" with no wall time. `announce` writes the text on
			// the next real frame (and clears it 5 s later on the same clock), so each advance is followed by
			// a settled frame BEFORE the assertion; without it "not announced" would pass for any input.
			vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
			const screen = await render(Harness, { props: { initial: 20 } });
			await settle();
			screen.component.prepend(7);
			await vi.advanceTimersByTimeAsync(900);
			await settle();
			expect(announcer()).not.toContain("7 items");
			screen.component.append(2);
			screen.component.append(3);
			await vi.advanceTimersByTimeAsync(900);
			vi.useRealTimers();
			await waitFor(() => announcer().includes("5 items"));
		},
		SLOW_FLOW
	);

	it("has no axe violations: empty, populated, loading more", async () => {
		const empty = await render(Harness, { props: { initial: 0, withEmpty: true } });
		await expect.element(empty.getByText("Nothing yet")).toBeVisible();
		expect(await checkA11y(empty.container)).toHaveNoViolations();
		empty.unmount();

		const full = await render(Harness, { props: { initial: 100, hasMore: true } });
		await settle();
		expect(await checkA11y(full.container)).toHaveNoViolations();
		full.unmount();

		const loading = await render(Harness, {
			props: { initial: 100, hasMore: true, loadingMore: true },
		});
		await settle();
		expect(await checkA11y(loading.container)).toHaveNoViolations();
	});
});

describe("VirtualList scroll chaining (#711)", () => {
	it("contains vertical overscroll only, horizontal swipes chain to the page", async () => {
		const screen = await render(Harness, { props: { initial: 5 } });
		const style = getComputedStyle(scroller(screen.container));
		expect(style.overscrollBehaviorY).toBe("contain");
		expect(style.overscrollBehaviorX).not.toBe("contain");
	});
});

describe("VirtualList swapping the list (#865)", () => {
	it(
		"opens a different list at its end even when the user had scrolled up",
		async () => {
			const screen = await render(Harness, { props: { initial: 120 } });
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = el.scrollHeight / 2;
			await settle();
			expect(el.scrollHeight - el.scrollTop - el.clientHeight).toBeGreaterThan(200);
			screen.component.swap(1000, 80);
			await waitFor(() => rowOf(screen.container, 1079) !== null);
			await settle();
			expect(el.scrollHeight - el.scrollTop - el.clientHeight).toBeLessThan(2);
			expect(rowOf(screen.container, 1079)).not.toBeNull();
		},
		SLOW_FLOW
	);

	it(
		"keeps following the tail when rows are appended to the same list",
		async () => {
			const screen = await render(Harness, { props: { initial: 120 } });
			await settle();
			const el = scroller(screen.container);
			screen.component.append(5);
			await waitFor(() => rowOf(screen.container, 125) !== null);
			await settle();
			expect(el.scrollHeight - el.scrollTop - el.clientHeight).toBeLessThan(2);
		},
		SLOW_FLOW
	);

	it(
		"does not pull a scrolled-up reader down when rows are appended",
		async () => {
			const screen = await render(Harness, { props: { initial: 120 } });
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = el.scrollHeight / 2;
			await settle();
			const at = el.scrollTop;
			screen.component.append(5);
			await settle();
			expect(Math.abs(el.scrollTop - at)).toBeLessThanOrEqual(1);
		},
		SLOW_FLOW
	);
});

describe("VirtualList returning to the pinned offset (#1033)", () => {
	const gap = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight;
	// Walks the whole list so every row is measured: the end offset then stays put while the user
	// scrolls, which is what lets a wheel return to exactly the offset pin() last wrote.
	const measureAll = async (el: HTMLElement) => {
		for (let y = el.scrollHeight; y >= 0; y -= 150) {
			el.scrollTop = y;
			await frame();
		}
		for (let y = 0; y <= el.scrollHeight; y += 150) {
			el.scrollTop = y;
			await frame();
		}
		el.scrollTop = el.scrollHeight;
		await settle();
		await settle();
		expect(gap(el)).toBeLessThan(2);
	};

	it(
		"stays at the bottom after 200px up and 400px down, then the last row grows",
		async () => {
			const screen = await render(Harness, { props: { initial: 60 } });
			await settle();
			const el = scroller(screen.container);
			await measureAll(el);
			const pinned = el.scrollTop;
			el.scrollTop = pinned - 200;
			await settle();
			expect(gap(el)).toBeGreaterThan(150);
			el.scrollTop = pinned + 400;
			await settle();
			expect(el.scrollTop).toBe(pinned);
			screen.component.growLast();
			await settle();
			expect(gap(el)).toBeLessThanOrEqual(1);
		},
		SLOW_FLOW
	);

	it(
		"stays at the bottom after PageUp then End, then the last row grows",
		async () => {
			const screen = await render(Harness, { props: { initial: 60 } });
			await settle();
			const el = scroller(screen.container);
			await measureAll(el);
			el.focus();
			await userEvent.keyboard("{PageUp}");
			await waitFor(() => gap(el) > 150);
			// The page key scrolls smoothly; an End pressed while that animation runs is dropped by Chromium
			// (the scroll ends at the PageUp target), so wait for it to come to rest first (#1476).
			await still(el);
			await userEvent.keyboard("{End}");
			await waitFor(() => gap(el) < 2);
			await settle();
			expect(gap(el)).toBeLessThan(2);
			screen.component.growLast();
			await settle();
			expect(gap(el)).toBeLessThanOrEqual(1);
		},
		SLOW_FLOW
	);
});

describe("VirtualList height='100%' (#830)", () => {
	it("bounds the scroller to a percentage of its parent", async () => {
		const screen = await render(Harness, { props: { initial: 200, height: "100%" } });
		const host = screen.container as HTMLElement;
		host.style.height = "200px";
		host.style.width = "300px";
		await settle();
		const el = scroller(host);
		expect(el.getBoundingClientRect().height).toBeCloseTo(200, 0);
		expect(el.scrollHeight).toBeGreaterThan(el.clientHeight);
	});
});

describe("VirtualList frame (#913)", () => {
	const scroller = () => document.querySelector(".ca-virtual-list__scroller") as HTMLElement;
	it("draws no frame of its own: the screen it sits in decides", async () => {
		await render(Harness, { initial: 5 });
		const s = getComputedStyle(scroller());
		expect(s.borderTopWidth).toBe("0px");
		expect(s.borderTopLeftRadius).toBe("0px");
	});

	it("bordered draws today's frame", async () => {
		const screen = await render(Harness, { initial: 5, bordered: true });
		const s = getComputedStyle(scroller());
		expect(Number.parseFloat(s.borderTopWidth)).toBeGreaterThan(0);
		expect(Number.parseFloat(s.borderTopLeftRadius)).toBeGreaterThan(0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("VirtualList load-earlier header (#1032)", () => {
	const head = (c: Element) => c.querySelector(".ca-virtual-list__head") as HTMLElement;
	const rect = (el: Element) => el.getBoundingClientRect();
	const overlaps = (a: Element, b: Element) => {
		const [x, y] = [rect(a), rect(b)];
		return x.top < y.bottom - 0.5 && y.top < x.bottom - 0.5;
	};

	it(
		"is not over any row once the list is scrolled away from the start",
		async () => {
			const screen = await render(Harness, {
				props: { initial: 80, hasMore: true, onloadmore: () => {} },
			});
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = el.scrollHeight / 2;
			await settle();
			const box = rect(el);
			const h = rect(head(screen.container));
			// Scrolled out of view: it is part of the content, not floating over the viewport.
			expect(h.bottom <= box.top + 0.5 || h.top >= box.bottom - 0.5).toBe(true);
			for (const li of lis(screen.container))
				expect(overlaps(head(screen.container), li)).toBe(false);
		},
		SLOW_FLOW
	);

	it(
		"leaves the first row below it at scrollTop 0",
		async () => {
			const screen = await render(Harness, {
				props: { initial: 80, hasMore: true, onloadmore: () => {} },
			});
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = 0;
			await waitFor(() => rowOf(screen.container, 1) !== null);
			await settle();
			const first = rowOf(screen.container, 1) as HTMLElement;
			const control = screen.container.querySelector(".ca-virtual-list__older") as HTMLElement;
			expect(overlaps(control, first)).toBe(false);
			expect(overlaps(head(screen.container), first)).toBe(false);
			expect(rect(first).top).toBeGreaterThanOrEqual(rect(head(screen.container)).bottom - 0.5);
		},
		SLOW_FLOW
	);

	it(
		"keeps the visible row in place when older rows arrive with the header present",
		async () => {
			const screen = await render(Harness, {
				props: { initial: 300, hasMore: true, onloadmore: () => {} },
			});
			await settle();
			const el = scroller(screen.container);
			el.scrollTop = 4000;
			await settle();
			const box = rect(el);
			const anchor = lis(screen.container)
				.map((li) => li.querySelector("[data-key]") as HTMLElement)
				.find((n) => rect(n).top >= box.top + 1) as HTMLElement;
			const key = Number(anchor.dataset.key);
			const before = top(anchor);
			screen.component.prepend(20);
			await waitFor(() =>
				lis(screen.container).some((li) => li.getAttribute("aria-setsize") === "320")
			);
			await settle();
			const moved = rowOf(screen.container, key) as HTMLElement;
			expect(Math.abs(top(moved) - before)).toBeLessThanOrEqual(1);
		},
		SLOW_FLOW
	);

	it("has the same height as button, loading and (while mounted) no-more states", async () => {
		const screen = await render(Harness, {
			props: { initial: 20, hasMore: true, onloadmore: () => {} },
		});
		await settle();
		const button = rect(head(screen.container)).height;
		expect(button).toBeGreaterThan(0);
		await screen.rerender({ initial: 20, hasMore: true, loadingMore: true, onloadmore: () => {} });
		await settle();
		const loading = rect(head(screen.container)).height;
		expect(loading).toBe(button);
	});
});
