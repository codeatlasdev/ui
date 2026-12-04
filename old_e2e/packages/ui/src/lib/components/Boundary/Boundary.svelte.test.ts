import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import type { Resource } from "../../resource/resource.svelte.js";
import { readShifts } from "../../testing/audit-detectors.js";
import { observeShifts } from "../../testing/detectors.js";
import Harness from "./Boundary.test.svelte";

const w = window as unknown as { __caShifts?: unknown };
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	w.__caShifts = undefined;
	document.documentElement.classList.remove("dark");
});

const ROWS = ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5"];
/** A loader that answers after `ms` on the fake clock and honours the abort signal. */
const answerIn =
	<T>(ms: number, value: T) =>
	(signal: AbortSignal) =>
		new Promise<T>((resolve, reject) => {
			const t = setTimeout(() => resolve(value), ms);
			signal.addEventListener("abort", () => {
				clearTimeout(t);
				reject(new DOMException("aborted", "AbortError"));
			});
		});
const fake = () => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
const frames = async (n = 4) => {
	for (let i = 0; i < n; i++) {
		const { promise, resolve } = Promise.withResolvers<void>();
		requestAnimationFrame(() => resolve());
		await promise;
	}
};
const region = (c: Element) => c.querySelector<HTMLElement>(".ca-boundary") as HTMLElement;
const loading = (c: Element) => c.querySelector<HTMLElement>(".ca-boundary__loading");
const polite = () =>
	document.querySelector<HTMLElement>("[data-ca-announcer=polite]")?.textContent ?? "";
const resourceOf = (s: { component: unknown }) =>
	(s.component as { resource: Resource<string[]> }).resource;

// devWarn prints once per key for the page's lifetime: the warning case runs FIRST, before any other render of a
// collection without an `empty` snippet uses the key up.
describe("Boundary dev warning", () => {
	it("warns in dev when a collection has no `empty` handling", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		await render(Harness, { props: { load: async () => ROWS } });
		await expect.poll(() => warn.mock.calls.length).toBe(1);
		expect(String(warn.mock.calls[0][0])).toMatch(/^\[ca-ui\] Boundary.*`empty`/);
	});
});

describe("Boundary loading", () => {
	it("skeleton and content share one geometry: no layout shift on a 1.5 s load", async () => {
		fake();
		observeShifts();
		const screen = await render(Harness, {
			props: { load: answerIn(1500, ROWS), shape: "list:5" },
		});
		await vi.advanceTimersByTimeAsync(1100);
		await frames();
		const skeletonBox = region(screen.container).getBoundingClientRect();
		expect(skeletonBox.height).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(500);
		await expect.element(screen.getByTestId("rows")).toBeVisible();
		await frames();
		expect(region(screen.container).getBoundingClientRect().height).toBeCloseTo(
			skeletonBox.height,
			0
		);
		expect(readShifts().total).toBe(0);
	});

	it("shows no loading indicator before `delay` (1 s) and keeps the region busy", async () => {
		fake();
		const screen = await render(Harness, { props: { load: answerIn(5000, ROWS) } });
		await vi.advanceTimersByTimeAsync(999);
		const box = region(screen.container);
		expect(box.getAttribute("aria-busy")).toBe("true");
		expect(getComputedStyle(loading(screen.container) as HTMLElement).visibility).toBe("hidden");
		await vi.advanceTimersByTimeAsync(1);
		await frames();
		expect(getComputedStyle(loading(screen.container) as HTMLElement).visibility).toBe("visible");
		expect(box.getAttribute("aria-busy")).toBe("true");
	});

	it("`delay` is configurable", async () => {
		fake();
		const screen = await render(Harness, { props: { load: answerIn(5000, ROWS), delay: 200 } });
		await vi.advanceTimersByTimeAsync(199);
		expect(getComputedStyle(loading(screen.container) as HTMLElement).visibility).toBe("hidden");
		await vi.advanceTimersByTimeAsync(1);
		await frames();
		expect(getComputedStyle(loading(screen.container) as HTMLElement).visibility).toBe("visible");
	});

	it("the shape sets the number of placeholder rows", async () => {
		fake();
		const screen = await render(Harness, {
			props: { load: answerIn(5000, ROWS), shape: "list:3" },
		});
		expect(screen.container.querySelectorAll(".ca-boundary__list > .ca-skeleton")).toHaveLength(3);
	});

	it("is not busy once the data is there", async () => {
		fake();
		const screen = await render(Harness, { props: { load: answerIn(100, ROWS) } });
		await vi.advanceTimersByTimeAsync(100);
		await expect.element(screen.getByTestId("rows")).toBeVisible();
		expect(region(screen.container).getAttribute("aria-busy")).toBeNull();
		expect(loading(screen.container)).toBeNull();
	});
});

describe("Boundary empty and error", () => {
	it("renders the `empty` snippet for an empty collection and announces it", async () => {
		const screen = await render(Harness, { props: { load: async () => [], custom: "empty" } });
		await expect.element(screen.getByTestId("custom-empty")).toBeVisible();
		await expect.poll(polite).toBe("Nothing here yet");
	});

	it("falls back to an EmptyState when no `empty` snippet is given", async () => {
		const screen = await render(Harness, { props: { load: async () => [] } });
		await expect.element(screen.getByRole("group", { name: "Nothing here yet" })).toBeVisible();
	});

	it("renders QueryError with a retry on failure, announced once, and retries", async () => {
		let n = 0;
		const load = async () => {
			if (n++ === 0) throw new Error("down");
			return ROWS;
		};
		const screen = await render(Harness, { props: { load } });
		await expect.element(screen.getByRole("heading", { name: "Couldn't load this" })).toBeVisible();
		await expect.poll(polite).toBe("Couldn't load this");
		await screen.getByRole("button", { name: "Try again" }).click();
		await expect.element(screen.getByTestId("rows")).toBeVisible();
		expect(screen.container.querySelector(".ca-error-page")).toBeNull();
	});

	it("a custom `error` snippet gets the error and a retry, and is announced", async () => {
		let n = 0;
		const load = async () => {
			if (n++ === 0) throw new Error("down");
			return ROWS;
		};
		const screen = await render(Harness, { props: { load, custom: "error" } });
		await expect.element(screen.getByTestId("custom-error")).toBeVisible();
		await expect.poll(polite).toBe("Couldn't load this");
		await screen.getByRole("button", { name: "Again" }).click();
		await expect.element(screen.getByTestId("rows")).toBeVisible();
	});
});

describe("Boundary replacement", () => {
	it("aborts the load it replaces and shows only the latest answer", async () => {
		const signals: AbortSignal[] = [];
		const resolvers: ((v: string[]) => void)[] = [];
		const load = (signal: AbortSignal) => {
			signals.push(signal);
			// Ignores the signal on purpose: a stale answer must still not win.
			return new Promise<string[]>((r) => resolvers.push(r));
		};
		const screen = await render(Harness, { props: { load } });
		const resource = resourceOf(screen);
		void resource.reload();
		expect(signals).toHaveLength(2);
		expect(signals[0].aborted).toBe(true);
		expect(signals[1].aborted).toBe(false);
		resolvers[1](["NEW"]);
		await expect.element(screen.getByText("NEW")).toBeVisible();
		resolvers[0](["OLD"]);
		await frames();
		expect(screen.container.textContent).not.toContain("OLD");
	});
});

describe("Boundary a11y", () => {
	for (const scheme of ["light", "dark"] as const) {
		it(`has no violations loading, ready, empty and failed (${scheme})`, async () => {
			if (scheme === "dark") document.documentElement.classList.add("dark");
			const answer = Promise.withResolvers<string[]>();
			const pending = await render(Harness, { props: { load: () => answer.promise, delay: 0 } });
			await expect
				.poll(() => getComputedStyle(loading(pending.container) as HTMLElement).visibility)
				.toBe("visible");
			expect(await checkA11y(pending.container)).toHaveNoViolations();
			answer.resolve(ROWS);
			await expect.element(pending.getByTestId("rows")).toBeVisible();
			expect(await checkA11y(pending.container)).toHaveNoViolations();
			const empty = await render(Harness, { props: { load: async () => [], custom: "empty" } });
			await expect.element(empty.getByTestId("custom-empty")).toBeVisible();
			expect(await checkA11y(empty.container)).toHaveNoViolations();
			const failed = await render(Harness, {
				props: { load: async () => Promise.reject(new Error("x")) },
			});
			await expect
				.element(failed.getByRole("heading", { name: "Couldn't load this" }))
				.toBeVisible();
			expect(await checkA11y(failed.container)).toHaveNoViolations();
		});
	}
});
