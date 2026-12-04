import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import TimedProbe from "./TimedProbe.test.svelte";

const out = (c: HTMLElement, id: string) => c.querySelector(`[data-testid="${id}"]`)?.textContent;
const type = (c: HTMLElement, value: string) => {
	const input = c.querySelector("input") as HTMLInputElement;
	input.value = value;
	input.dispatchEvent(new Event("input", { bubbles: true }));
};

const press = (c: HTMLElement, n: number) =>
	c.querySelectorAll("button")[n].dispatchEvent(new MouseEvent("click", { bubbles: true }));

afterEach(() => vi.useRealTimers());

describe("Debounced and Throttled (#1191)", () => {
	it("Debounced follows after the quiet period, only the last change lands", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
		const screen = await render(TimedProbe, { props: { ms: 100 } });
		type(screen.container, "a");
		await vi.advanceTimersByTimeAsync(60);
		type(screen.container, "ab");
		await vi.advanceTimersByTimeAsync(60);
		expect(out(screen.container, "debounced")).toBe("");
		await vi.advanceTimersByTimeAsync(50);
		expect(out(screen.container, "debounced")).toBe("ab");
	});

	it("Throttled takes the first change at once and the last at the end of the window", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
		vi.setSystemTime(10_000);
		const screen = await render(TimedProbe, { props: { ms: 100 } });
		await vi.advanceTimersByTimeAsync(200);
		type(screen.container, "a");
		await vi.advanceTimersByTimeAsync(0);
		expect(out(screen.container, "throttled")).toBe("a");
		type(screen.container, "ab");
		await vi.advanceTimersByTimeAsync(10);
		type(screen.container, "abc");
		await vi.advanceTimersByTimeAsync(10);
		expect(out(screen.container, "throttled")).toBe("a");
		await vi.advanceTimersByTimeAsync(100);
		expect(out(screen.container, "throttled")).toBe("abc");
	});

	it("set is immediate and cancel drops the change that is waiting", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
		const screen = await render(TimedProbe, { props: { ms: 100 } });
		type(screen.container, "x");
		await vi.advanceTimersByTimeAsync(10);
		press(screen.container, 1);
		await vi.advanceTimersByTimeAsync(200);
		expect(out(screen.container, "debounced")).toBe("");
		press(screen.container, 0);
		await vi.advanceTimersByTimeAsync(0);
		expect(out(screen.container, "debounced")).toBe("forced");
	});
});
