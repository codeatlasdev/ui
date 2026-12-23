import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import { CalendarDate, CalendarDateTime } from "@internationalized/date";
import { flushSync } from "svelte";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DatePicker from "./DatePicker.svelte";
import DateRangePicker from "./DateRangePicker.svelte";

// happy-dom has no top layer: the popover opened by the prop asks for it.
const proto = HTMLElement.prototype as { showPopover?: () => void; hidePopover?: () => void };
const had = { show: proto.showPopover, hide: proto.hidePopover };
beforeAll(() => {
	proto.showPopover ??= () => {};
	proto.hidePopover ??= () => {};
});
afterAll(() => {
	proto.showPopover = had.show;
	proto.hidePopover = had.hide;
});

describe("DateRangePicker trigger=button (#2512)", () => {
	it("names the button by label and range, and a preset changes it", async () => {
		const onchange = mock();
		const screen = render(DateRangePicker, {
			trigger: "button",
			label: "Period",
			locale: "en-US",
			presets: true,
			today: new CalendarDate(2026, 3, 10),
			value: { start: new CalendarDate(2026, 3, 1), end: new CalendarDate(2026, 3, 5) },
			onchange,
		} as never);
		const button = screen.container.querySelector<HTMLButtonElement>("button")!;
		expect(screen.container.querySelectorAll('[role="spinbutton"]')).toHaveLength(0);
		expect(button.getAttribute("aria-label")).toMatch(/^Period: Mar 1.+5, 2026$/);
		await click(button);
		const today = await until(() => screen.queryByRole("button", { name: "Today" }));
		await click(today);
		flushSync();
		expect(onchange).toHaveBeenCalledTimes(1);
		expect(button.getAttribute("aria-label")).toContain("Mar 10, 2026");
		expect(button.getAttribute("aria-expanded")).toBe("false");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

// The "date plus time" field an app built from two native inputs.
describe("DatePicker granularity=minute", () => {
	it("a day picked in the calendar keeps the time of the placeholder", async () => {
		const onchange = mock();
		const screen = render(DatePicker, {
			label: "Send at",
			granularity: "minute",
			placeholder: new CalendarDateTime(2026, 3, 10, 9, 0),
			onchange,
		} as never);
		await click(screen.getByRole("button", { name: "Open calendar" }));
		const day = await until(() =>
			document.querySelector<HTMLElement>(
				'[data-value="2026-03-12"], [aria-label*="12 de março"], [aria-label*="March 12"]'
			)
		);
		await click(day);
		expect(String(onchange.mock.calls.at(-1)?.[0])).toBe("2026-03-12T09:00:00");
	});
});

describe("DateRangePicker trigger=button, locked (#2677)", () => {
	for (const lock of ["readonly", "disabled"]) {
		it(`${lock}: offers no Clear`, async () => {
			const screen = render(DateRangePicker, {
				trigger: "button",
				label: "Period",
				clearable: true,
				[lock]: true,
				value: { start: new CalendarDate(2026, 3, 1), end: new CalendarDate(2026, 3, 5) },
			} as never);
			await screen.rerender({ open: true });
			await until(() => document.querySelector("[data-ca-day]"));
			expect(screen.queryByRole("button", { name: "Clear dates" })).toBeNull();
			expect(document.body.textContent).not.toContain("Clear dates");
		});
	}
});
