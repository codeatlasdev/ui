import { describe, expect, it } from "bun:test";
import { CalendarDate } from "@internationalized/date";
import { createRawSnippet } from "svelte";
import {
	checkA11y,
	click,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import EventCalendar from "./EventCalendar.svelte";

const day = createRawSnippet<[{ date: CalendarDate }]>((args) => ({
	render: () => `<small>total ${args().date}</small>`,
}));

describe("EventCalendar month day content (#2374)", () => {
	it("draws the snippet under the number and the class on the cell; the day still works", async () => {
		const slots: string[] = [];
		const { container } = render(EventCalendar, {
			date: new CalendarDate(2026, 3, 10),
			timeZone: "UTC",
			day,
			dayClass: (d: CalendarDate) => String(d) === "2026-03-10" && "holiday",
			onSlotClick: (s: { start: Date }) => slots.push(s.start.toISOString().slice(0, 10)),
		});
		const cell = container.querySelector<HTMLElement>('[data-day="2026-03-10"]')!;
		expect(cell.classList.contains("holiday")).toBe(true);
		expect(container.querySelectorAll(".holiday").length).toBe(1);
		const small = cell.querySelector("small")!;
		expect(small.textContent).toBe("total 2026-03-10");
		expect(cell.querySelector(".ca-evcal__daynum")!.nextElementSibling!.contains(small)).toBe(true);
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(small);
		await press(cell, "Enter");
		expect(slots).toEqual(["2026-03-10", "2026-03-10"]);
		await press(cell, "ArrowRight");
		await until(() => document.activeElement?.getAttribute("data-day") === "2026-03-11");
	});
});
