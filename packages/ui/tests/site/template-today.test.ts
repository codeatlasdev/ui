import { describe, expect, it } from "bun:test";
import { TODAY as TIDE_TODAY } from "../../../../site/src/templates/auth/tide/data.ts";
import { events } from "../../../../site/src/templates/torra/data/activity.ts";
import { MONTH_NAMES } from "../../../../site/src/templates/torra/data/cafes.ts";
import { invoices } from "../../../../site/src/templates/torra/data/invoices.ts";
import { orders } from "../../../../site/src/templates/torra/data/orders.ts";
import { addDays, longDay, TODAY } from "../../../../site/src/templates/torra/format.ts";

// The templates are read one after another: two "today"s, or a payment from tomorrow, show they are mock-ups.
describe("the day the templates live in", () => {
	it("is the same for the bank and the roaster", () => {
		expect(Number(TODAY.slice(8))).toBe(TIDE_TODAY);
		expect(longDay(TODAY)).toBe("Wednesday, December 23");
	});

	it("has nothing done in the future and nothing open in the past", () => {
		expect(events.filter((e) => e.day > TODAY)).toEqual([]);
		expect(events[0].day).toBe(TODAY);
		expect(orders.filter((o) => o.ships < TODAY)).toEqual([]);
		expect(invoices.filter((i) => i.issued > TODAY || (i.paid && i.paid > TODAY))).toEqual([]);
		expect(invoices.filter((i) => i.due !== addDays(i.issued, 14))).toEqual([]);
	});

	it("ends the sales charts on this month", () => {
		const month = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });
		expect(MONTH_NAMES.at(-1)).toBe(month.format(new Date(TODAY)));
	});
});
