import { describe, expect, it, jest } from "bun:test";
import { flushSync } from "svelte";
import {
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../../i18n/state.svelte.js";
import TimePlayer from "./TimePlayer.svelte";

const days = [1, 2, 3, 4].map((d) => new Date(2026, 0, d));
const props = { days, values: [5, 1, 7, 2], label: "Orders by day" };
const now = (c: HTMLElement) => c.querySelector("output")!.textContent;

describe("TimePlayer (#2552)", () => {
	it("starts on the whole span, says date and count, never plays alone", async () => {
		const { container, getByRole } = render(TimePlayer, props);
		expect(now(container)).toBe("Jan 1 – Jan 4: 15");
		expect(getByRole("button", { name: "Play", exact: true })).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("plays day by day and stops at the end", async () => {
		jest.useFakeTimers();
		try {
			const { container, getByRole } = render(TimePlayer, props);
			await click(getByRole("button", { name: "Play", exact: true }));
			expect(now(container)).toBe("Jan 1: 5");
			jest.advanceTimersByTime(1000);
			flushSync();
			expect(now(container)).toBe("Jan 2: 1");
			jest.advanceTimersByTime(5000);
			flushSync();
			expect(now(container)).toBe("Jan 4: 2");
			expect(getByRole("button", { name: "Play", exact: true })).not.toBeNull();
		} finally {
			jest.useRealTimers();
		}
	});

	it("steps the window with the arrows; a handle says its date", async () => {
		const { container, getByRole } = render(TimePlayer, {
			...props,
			range: { start: days[1]!, end: days[2]! },
		});
		await press(getByRole("group", { name: "Orders by day" }), "ArrowRight");
		expect(now(container)).toBe("Jan 3 – Jan 4: 9");
		expect(container.querySelector('[role="slider"]')!.getAttribute("aria-valuetext")).toBe(
			"Jan 3: 7"
		);
	});

	it("writes dates in the app's locale", () => {
		setLocale("pt-BR");
		try {
			expect(now(render(TimePlayer, props).container)).toStartWith("1 de jan.");
		} finally {
			setLocale("en");
		}
	});

	it("says there is nothing to play", async () => {
		const { container } = render(TimePlayer, { days: [], values: [], label: "Empty" });
		expect(now(container)).toBe("No days to play");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
