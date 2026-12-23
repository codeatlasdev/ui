import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { click, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DateField from "./DateField.svelte";
import DatePicker from "./DatePicker.svelte";
import DateRangePicker from "./DateRangePicker.svelte";

const day = (n: string) =>
	until(() => document.querySelector<HTMLElement>(`[data-ca-day][data-value="2026-03-${n}"]`));
const segments = (root: ParentNode) =>
	[...root.querySelectorAll('[role="spinbutton"]')].map((s) => s.textContent?.trim()).join("/");

describe("ISO strings in the date fields (#2717)", () => {
	it("DatePicker shows a string and answers a string, from the calendar and from Clear", async () => {
		const onchange = mock();
		const screen = render(DatePicker, {
			label: "Day",
			value: "2026-03-10",
			clearable: true,
			onchange,
		} as never);
		expect(segments(screen.container)).toBe("10/03/2026");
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
		expect(segments(screen.container)).toContain("01/03/2026");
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
