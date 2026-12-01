import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import Harness from "./EventCalendar.test.svelte";
import type { CalendarEvent } from "./types.js";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const key = async (el: Element, k: string, init: KeyboardEventInit = {}) => {
	el.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })
	);
	await frame();
};
const live = () =>
	Array.from(document.querySelectorAll("[data-ca-announcer]"))
		.map((el) => el.textContent)
		.join("|");
const state = (c: Element) => c.querySelector("[data-testid=state]")?.textContent ?? "";
// Lookups assert that the element exists, so a missing one is a failed expectation, not a TypeError.
const found = <T extends Element>(el: T | null | undefined, what: string): T => {
	expect(el, what).toBeTruthy();
	return el as T;
};
const cell = (c: Element, day: string) =>
	found(c.querySelector<HTMLElement>(`[data-day="${day}"]`), `cell ${day}`);
const evt = (c: Element, text: string) =>
	found(
		Array.from(c.querySelectorAll<HTMLElement>(".ca-evcal__event")).find((e) =>
			e.textContent?.includes(text)
		),
		`event ${text}`
	);
const q = (c: Element, sel: string) => found(c.querySelector<HTMLElement>(sel), sel);
const center = (el: Element) => {
	const r = el.getBoundingClientRect();
	return [r.left + r.width / 2, r.top + r.height / 2] as const;
};
function pointer(type: string, x: number, y: number, target?: EventTarget) {
	(target ?? document).dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			composed: true,
			clientX: x,
			clientY: y,
			pointerId: 3,
			pointerType: "mouse",
			isPrimary: true,
			button: 0,
		})
	);
}

const review: CalendarEvent = {
	id: "review",
	title: "Review",
	start: "2026-11-18T09:00:00Z",
	end: "2026-11-18T10:00:00Z",
	color: "info",
};
const trip: CalendarEvent = {
	id: "trip",
	title: "Trip",
	allDay: true,
	start: "2026-11-19",
	end: "2026-11-20",
};

describe("EventCalendar month", () => {
	it("lists an event on its day and a multi-day one on each day", async () => {
		const { container: c } = await render(Harness, { props: { events: [review, trip] } });
		expect(cell(c, "2026-11-18").textContent).toContain("Review");
		expect(cell(c, "2026-11-19").textContent).toContain("Trip");
		expect(cell(c, "2026-11-20").textContent).toContain("Trip");
		expect(cell(c, "2026-11-21").textContent).not.toContain("Trip");
	});

	it("starts the week on weekStartsOn and names days in the locale", async () => {
		const mon = await render(Harness, { props: { weekStartsOn: 1 } });
		expect(q(mon.container, ".ca-evcal__cell").getAttribute("data-day")).toBe("2026-10-26");
		const sun = await render(Harness, { props: { weekStartsOn: 0, locale: "pt-BR" } });
		const heads = Array.from(sun.container.querySelectorAll("[role=columnheader]")).map(
			(h) => h.textContent
		);
		expect(heads[0]).toBe("dom.");
		expect(q(sun.container, ".ca-evcal__cell").getAttribute("data-day")).toBe("2026-11-01");
		expect(q(sun.container, ".ca-evcal__title-text").textContent).toBe("novembro de 2026");
	});

	it("shows +N more past maxEventsPerDay and opens that day", async () => {
		const many = [1, 2, 3, 4].map((i) => ({
			id: `e${i}`,
			title: `Event ${i}`,
			start: `2026-11-18T0${i}:00:00Z`,
		}));
		const { container: c } = await render(Harness, { props: { events: many, maxEventsPerDay: 3 } });
		const more = q(cell(c, "2026-11-18"), ".ca-evcal__more");
		expect(more.textContent).toContain("+2 more");
		expect(cell(c, "2026-11-18").querySelectorAll(".ca-evcal__event")).toHaveLength(2);
		more.click();
		await frame();
		expect(state(c)).toContain("day 2026-11-18");
	});

	it("moves focus between days with the arrows and across months with PageDown", async () => {
		const { container: c } = await render(Harness, {});
		const start = cell(c, "2026-11-18");
		start.focus();
		await key(start, "ArrowRight");
		expect(document.activeElement).toBe(cell(c, "2026-11-19"));
		await key(document.activeElement as Element, "ArrowDown");
		expect(document.activeElement).toBe(cell(c, "2026-11-26"));
		await key(document.activeElement as Element, "Home");
		expect(document.activeElement).toBe(cell(c, "2026-11-23"));
		await key(document.activeElement as Element, "PageDown");
		expect(document.activeElement?.getAttribute("data-day")).toBe("2026-12-23");
		expect(q(c, ".ca-evcal__title-text").textContent).toBe("December 2026");
	});

	it("has exactly one day in the tab order", async () => {
		const { container: c } = await render(Harness, {});
		expect(c.querySelectorAll('.ca-evcal__cell[tabindex="0"]')).toHaveLength(1);
	});
});

describe("EventCalendar toolbar", () => {
	it("steps the period and switches the view", async () => {
		const { container: c } = await render(Harness, { props: { events: [review] } });
		const next = q(c, '[aria-label="Next"]');
		next.click();
		await frame();
		expect(state(c)).toContain("2026-12-18");
		q(c, '[aria-label="Previous"]').click();
		await frame();
		const week = Array.from(c.querySelectorAll<HTMLElement>("[role=radio]")).find(
			(b) => b.textContent?.trim() === "Week"
		);
		week?.click();
		await frame();
		expect(state(c)).toMatch(/^week 2026-11-18/);
		q(c, ".ca-evcal__grid");
		expect(c.querySelectorAll(".ca-evcal__dayhead")).toHaveLength(7);
		await expect.poll(live).toContain("View: Week");
	});
});

describe("EventCalendar week", () => {
	it("places timed events by their time and lays overlaps side by side", async () => {
		const events = [
			review,
			{ id: "b", title: "Sync", start: "2026-11-18T09:30:00Z", end: "2026-11-18T10:30:00Z" },
		];
		const { container: c } = await render(Harness, { props: { events, view: "week" } });
		const a = evt(c, "Review");
		const b = evt(c, "Sync");
		expect(a.style.getPropertyValue("--ca-evcal-start")).toBe("540");
		expect(a.style.getPropertyValue("--ca-evcal-end")).toBe("600");
		expect([a, b].map((e) => e.style.getPropertyValue("--ca-evcal-lanes"))).toEqual(["2", "2"]);
		expect([a, b].map((e) => e.style.getPropertyValue("--ca-evcal-lane"))).toEqual(["0", "1"]);
		const ra = a.getBoundingClientRect();
		const rb = b.getBoundingClientRect();
		expect(rb.left).toBeGreaterThanOrEqual(ra.right - 1);
	});

	it("reads the same instant on another day in another time zone", async () => {
		const late: CalendarEvent = {
			id: "late",
			title: "Late",
			start: "2026-11-18T02:30:00Z",
			end: "2026-11-18T02:50:00Z",
		};
		const utc = await render(Harness, { props: { events: [late], timeZone: "UTC" } });
		expect(cell(utc.container, "2026-11-18").textContent).toContain("Late");
		const sp = await render(Harness, { props: { events: [late], timeZone: "America/Sao_Paulo" } });
		expect(cell(sp.container, "2026-11-17").textContent).toContain("Late");
		expect(cell(sp.container, "2026-11-18").textContent).not.toContain("Late");
	});

	it("keeps an all-day event in the all-day row", async () => {
		const { container: c } = await render(Harness, { props: { events: [trip], view: "day" } });
		expect(q(c, ".ca-evcal__allday").textContent).not.toContain("Trip");
		const wk = await render(Harness, { props: { events: [trip], view: "week" } });
		expect(q(wk.container, ".ca-evcal__allday").textContent).toContain("Trip");
	});

	it("reports a click on an empty slot with its start", async () => {
		const slots: { start: Date; allDay: boolean }[] = [];
		const { container: c } = await render(Harness, { props: { view: "day", slots } });
		const slot = found(c.querySelectorAll<HTMLElement>(".ca-evcal__slot")[20], "slot"); // 10:00 in 30 minute slots
		slot.click();
		expect(slots).toEqual([{ start: new Date("2026-11-18T10:00:00Z"), allDay: false }]);
	});
});

describe("EventCalendar agenda", () => {
	it("groups the month's events by day and skips empty days", async () => {
		const { container: c } = await render(Harness, {
			props: { events: [review, trip], view: "agenda" },
		});
		const heads = Array.from(c.querySelectorAll(".ca-evcal__agenda-head")).map(
			(h) => h.textContent
		);
		expect(heads).toEqual([
			"Wednesday, November 18, 2026",
			"Thursday, November 19, 2026",
			"Friday, November 20, 2026",
		]);
	});

	it("says so when the month is empty", async () => {
		const { container: c } = await render(Harness, { props: { view: "agenda" } });
		expect(q(c, ".ca-evcal__empty").textContent).toBe("No events in this period");
	});
});

describe("EventCalendar events", () => {
	it("Enter opens the event and does not lift it", async () => {
		const clicks: CalendarEvent[] = [];
		const { container: c } = await render(Harness, { props: { events: [review], clicks } });
		const e = evt(c, "Review");
		e.focus();
		await key(e, "Enter");
		e.click();
		expect(clicks[0].id).toBe("review");
		expect(document.documentElement.hasAttribute("data-dnd-active")).toBe(false);
	});

	it("moves an event to another day with the keyboard", async () => {
		const changes: { event: CalendarEvent; previous: CalendarEvent }[] = [];
		const { container: c } = await render(Harness, { props: { events: [review], changes } });
		const e = evt(c, "Review");
		e.focus();
		await key(e, " ");
		await expect.poll(live).toContain("Review over Wednesday, November 18, 2026");
		await key(e, "ArrowRight");
		await key(e, "ArrowDown");
		await key(e, "Enter");
		expect(changes).toHaveLength(1);
		expect(changes[0].event.start).toBe("2026-11-26T09:00:00.000Z");
		expect(changes[0].event.end).toBe("2026-11-26T10:00:00.000Z");
		expect(changes[0].previous).toEqual(review);
		expect(state(c)).toContain("review=2026-11-26T09:00:00.000Z");
		await expect.poll(live).toContain("Review moved to Thu, Nov 26");
	});

	it("Escape puts the event back", async () => {
		const changes: { event: CalendarEvent; previous: CalendarEvent }[] = [];
		const { container: c } = await render(Harness, { props: { events: [review], changes } });
		const e = evt(c, "Review");
		e.focus();
		await key(e, " ");
		await key(e, "ArrowRight");
		await key(e, "Escape");
		expect(changes).toHaveLength(0);
	});

	it("moves an event with the pointer", async () => {
		const changes: { event: CalendarEvent; previous: CalendarEvent }[] = [];
		const { container: c } = await render(Harness, { props: { events: [review], changes } });
		const e = evt(c, "Review");
		const [x, y] = center(e);
		const [tx, ty] = center(cell(c, "2026-11-20"));
		pointer("pointerdown", x, y, e);
		pointer("pointermove", x + 12, y);
		pointer("pointermove", tx, ty);
		pointer("pointerup", tx, ty);
		await frame();
		expect(changes[0].event.start).toBe("2026-11-20T09:00:00.000Z");
	});

	it("moves an all-day event by days and keeps day strings", async () => {
		const changes: { event: CalendarEvent; previous: CalendarEvent }[] = [];
		const { container: c } = await render(Harness, { props: { events: [trip], changes } });
		const e = q(c, `[data-day="2026-11-19"] .ca-evcal__event`);
		e.focus();
		await key(e, " ");
		await key(e, "ArrowRight");
		await key(e, "Enter");
		expect(changes[0].event).toMatchObject({ start: "2026-11-20", end: "2026-11-21" });
	});

	it("moves a timed event to a slot in the week view", async () => {
		const changes: { event: CalendarEvent; previous: CalendarEvent }[] = [];
		const { container: c } = await render(Harness, {
			props: { events: [review], changes, view: "day" },
		});
		const e = evt(c, "Review");
		e.focus();
		await key(e, " ");
		await key(e, "ArrowDown");
		await key(e, "ArrowDown");
		await key(e, "Enter");
		expect(changes[0].event.start).toBe("2026-11-18T10:00:00.000Z");
		expect(changes[0].event.end).toBe("2026-11-18T11:00:00.000Z");
	});

	it("resizes the end by a slot with Shift+Arrow", async () => {
		const changes: { event: CalendarEvent; previous: CalendarEvent }[] = [];
		const { container: c } = await render(Harness, {
			props: { events: [review], changes, view: "day" },
		});
		const e = evt(c, "Review");
		e.focus();
		await key(e, "ArrowDown", { shiftKey: true });
		expect(changes[0].event.end).toBe("2026-11-18T10:30:00.000Z");
		expect(changes[0].event.start).toBe(review.start);
		await expect.poll(live).toContain("Review now ends");
		await key(evt(c, "Review"), "ArrowUp", { shiftKey: true });
		expect(changes[1].event.end).toBe("2026-11-18T10:00:00.000Z");
	});

	it("resizes with the pointer on the end handle", async () => {
		const changes: { event: CalendarEvent; previous: CalendarEvent }[] = [];
		const { container: c } = await render(Harness, {
			props: { events: [review], changes, view: "day" },
		});
		const handle = q(evt(c, "Review"), ".ca-evcal__resize");
		const hour = q(c, ".ca-evcal__slot").getBoundingClientRect().height * 2;
		const [x, y] = center(handle);
		pointer("pointerdown", x, y, handle);
		pointer("pointermove", x, y + hour, handle);
		pointer("pointerup", x, y + hour, handle);
		await frame();
		expect(changes[0].event.end).toBe("2026-11-18T11:00:00.000Z");
		expect(changes[0].event.start).toBe(review.start); // a resize, not a move
		expect(changes).toHaveLength(1);
	});

	it("does not move or resize a readonly event or when not editable", async () => {
		const changes: { event: CalendarEvent; previous: CalendarEvent }[] = [];
		const ro = { ...review, readonly: true };
		const a = await render(Harness, { props: { events: [ro], changes, view: "day" } });
		const e = evt(a.container, "Review");
		e.focus();
		await key(e, " ");
		await key(e, "ArrowDown", { shiftKey: true });
		expect(document.documentElement.hasAttribute("data-dnd-active")).toBe(false);
		expect(e.querySelector(".ca-evcal__resize")).toBeNull();
		const b = await render(Harness, { props: { events: [review], changes, editable: false } });
		const f = evt(b.container, "Review");
		f.focus();
		await key(f, " ");
		expect(document.documentElement.hasAttribute("data-dnd-active")).toBe(false);
		expect(changes).toHaveLength(0);
	});
});

describe("EventCalendar a11y", () => {
	for (const view of ["month", "week", "day", "agenda"] as const) {
		it(`has no axe violations in ${view}`, async () => {
			const { container } = await render(Harness, { props: { events: [review, trip], view } });
			expect(await checkA11y(container)).toHaveNoViolations();
		});
	}

	it("has none while an event is lifted", async () => {
		const { container } = await render(Harness, { props: { events: [review] } });
		const e = evt(container, "Review");
		e.focus();
		await key(e, " ");
		expect(await checkA11y(container)).toHaveNoViolations();
		await key(e, "Escape");
	});

	it("names a cell by its full date, and an event by its time and title first", async () => {
		const { container: c } = await render(Harness, { props: { events: [review] } });
		expect(cell(c, "2026-11-18").textContent).toContain("Wednesday, November 18, 2026");
		expect(evt(c, "Review").textContent).toMatch(/^9:00\sAM\s*Review/);
	});

	it("names +N more with the day it opens", async () => {
		const many = [1, 2, 3, 4].map((i) => ({
			id: `e${i}`,
			title: `Event ${i}`,
			start: `2026-11-18T0${i}:00:00Z`,
		}));
		const { container: c } = await render(Harness, { props: { events: many } });
		expect(q(c, ".ca-evcal__more").textContent).toBe(
			"+2 more events on Wednesday, November 18, 2026"
		);
	});
});
