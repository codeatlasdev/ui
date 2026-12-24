import { beforeEach, describe, expect, it, mock } from "bun:test";
import { CalendarDate } from "@internationalized/date";
import { flushSync, mount, unmount } from "svelte";
import { click, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../../i18n/state.svelte.ts";
import DateField from "./DateField.svelte";
import DatePicker from "./DatePicker.svelte";
import DateRangePicker from "./DateRangePicker.svelte";

const day = (n: string) =>
	until(() => document.querySelector<HTMLElement>(`[data-ca-day][data-value="2026-03-${n}"]`));
const segments = (root: ParentNode) =>
	[...root.querySelectorAll('[role="spinbutton"]')].map((s) => s.textContent?.trim()).join("/");

describe("ISO strings in the date fields (#2717)", () => {
	beforeEach(() => setLocale("en"));

	it("DatePicker shows a string and answers a string, from the calendar and from Clear", async () => {
		const onchange = mock();
		const screen = render(DatePicker, {
			label: "Day",
			value: "2026-03-10",
			clearable: true,
			onchange,
		} as never);
		expect(segments(screen.container)).toBe("03/10/2026");
		await click(screen.getByRole("button", { name: "Open calendar" }));
		await click(await day("12"));
		expect(onchange.mock.calls.at(-1)?.[0]).toBe("2026-03-12");
		await click(screen.getByRole("button", { name: "Clear date" }));
		expect(onchange.mock.calls.at(-1)?.[0]).toBe("");
	});

	it('DateRangePicker takes "" ends and answers strings', async () => {
		const onchange = mock();
		const screen = render(DateRangePicker, {
			label: "Period",
			value: { start: "2026-03-01", end: "2026-03-05" },
			clearable: true,
			onchange,
		} as never);
		expect(segments(screen.container)).toContain("03/01/2026");
		await click(screen.getByRole("button", { name: "Clear dates" }));
		flushSync();
		expect(onchange.mock.calls.at(-1)?.[0]).toEqual({ start: "", end: "" });
	});

	it("DateField native reads and writes the same text", () => {
		const onchange = mock();
		const { container } = render(DateField, {
			label: "Day",
			native: true,
			value: "2026-03-10",
			min: "2026-01-01",
			onchange,
		} as never);
		const input = container.querySelector<HTMLInputElement>('input[type="date"]')!;
		expect(input.value).toBe("2026-03-10");
		input.value = "2026-04-01";
		input.dispatchEvent(new Event("change", { bubbles: true }));
		flushSync();
		expect(onchange.mock.calls.at(-1)?.[0]).toBe("2026-04-01");
	});
});

describe("ISO strings: limits, empty fields, the button (#2720, #2677)", () => {
	it('starts from "" and holds string limits', async () => {
		const onchange = mock();
		const screen = render(DatePicker, {
			label: "Day",
			value: "",
			minValue: "2026-03-10",
			maxValue: "2026-03-20",
			placeholder: new CalendarDate(2026, 3, 15),
			onchange,
		} as never);
		await click(screen.getByRole("button", { name: "Open calendar" }));
		expect((await day("09")).getAttribute("aria-disabled")).toBe("true");
		await click(await day("12"));
		expect(onchange.mock.calls.at(-1)?.[0]).toBe("2026-03-12");
	});

	it("reports the picked date to a binding that updates later", async () => {
		const onchange = mock();
		const props = { label: "Day", onchange };
		Object.defineProperty(props, "value", { get: () => "2026-03-10", set() {}, enumerable: true });
		const target = document.body.appendChild(document.createElement("div"));
		// `render` copies props into its own state: a lagging binding needs `mount`.
		const view = mount(DatePicker, { target, props: props as never });
		flushSync();
		await click(target.querySelector<HTMLElement>('[aria-label="Open calendar"]')!);
		await click(await day("12"));
		expect(onchange.mock.calls.at(-1)?.[0]).toBe("2026-03-12");
		await unmount(view);
		target.remove();
	});

	it("the range button reads string ends", () => {
		const screen = render(DateRangePicker, {
			trigger: "button",
			label: "Period",
			locale: "en-US",
			value: { start: "2026-03-01", end: "2026-03-05" },
		} as never);
		expect(screen.container.querySelector("button")!.getAttribute("aria-label")).toMatch(
			/^Period: Mar 1.+5, 2026$/
		);
	});
});
