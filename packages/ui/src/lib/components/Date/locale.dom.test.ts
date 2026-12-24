import { afterEach, describe, expect, it } from "bun:test";
import { CalendarDate, Time } from "@internationalized/date";
import { flushSync } from "svelte";
import { click, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../../i18n/state.svelte.js";
import Calendar from "./Calendar.svelte";
import DateField from "./DateField.svelte";
import DatePicker from "./DatePicker.svelte";
import DateRangePicker from "./DateRangePicker.svelte";
import MonthPicker from "./MonthPicker.svelte";
import RangeCalendar from "./RangeCalendar.svelte";
import TimeField from "./TimeField.svelte";
import TimePicker from "./TimePicker.svelte";
import Provided from "./locale-provider.test.svelte";

const march = new CalendarDate(2026, 3, 10);
const segments = (root: ParentNode) =>
	[...root.querySelectorAll('[role="spinbutton"]')].map((s) => s.textContent?.trim()).join(" ");
const text = (root: ParentNode) => root.textContent ?? "";

// What each component writes for the same value in English (the default) and in Portuguese.
const cases = [
	["Calendar", Calendar, { value: march }, text, /March 2026/, /Março de 2026/],
	["RangeCalendar", RangeCalendar, { placeholder: march }, text, /March/, /Março/],
	["DateField", DateField, { label: "D", value: march }, segments, /^03 10 2026$/, /^10 03 2026$/],
	[
		"DatePicker",
		DatePicker,
		{ label: "D", value: march },
		segments,
		/^03 10 2026$/,
		/^10 03 2026$/,
	],
	[
		"DateRangePicker",
		DateRangePicker,
		{ label: "D", value: { start: march, end: march } },
		segments,
		/^03 10 2026 03 10 2026$/,
		/^10 03 2026 10 03 2026$/,
	],
	["MonthPicker", MonthPicker, { label: "M", value: march }, text, /March 2026/, /Março de 2026/],
	[
		"TimeField",
		TimeField,
		{ label: "T", value: new Time(14, 30) },
		segments,
		/^02 30 PM$/,
		/^14 30$/,
	],
	[
		"TimePicker",
		TimePicker,
		{ label: "T", value: new Time(14, 30) },
		segments,
		/^02 30 PM$/,
		/^14 30$/,
	],
] as const;

describe("date components follow the active locale", () => {
	afterEach(() => setLocale("en"));

	for (const [name, component, props, read, en, pt] of cases) {
		it(`${name}: English by default, follows setLocale, the prop wins`, () => {
			const { container } = render(component as never, props as never);
			expect(read(container)).toMatch(en);
			setLocale("pt-BR");
			flushSync();
			expect(read(container)).toMatch(pt);
			const fixed = render(component as never, { ...props, locale: "en-US" } as never);
			expect(read(fixed.container)).toMatch(en);
		});
	}

	it("an empty field orders its placeholders like the locale", () => {
		const { container } = render(DateField, { label: "D" } as never);
		expect(segments(container)).toBe("mm dd yyyy");
		setLocale("pt-BR");
		flushSync();
		expect(segments(container)).toBe("dd mm aaaa");
	});

	it("follows an I18nProvider, not setLocale, inside one", async () => {
		const screen = render(Provided, { locale: "pt-BR" });
		expect(segments(screen.container)).toBe("10 03 2026");
		await screen.rerender({ locale: "en" } as never);
		expect(segments(screen.container)).toBe("03 10 2026");
	});

	it("the TimePicker list uses the clock of the locale", async () => {
		setLocale("pt-BR");
		const screen = render(TimePicker, { label: "T", value: new Time(14, 30) } as never);
		await click(screen.getByRole("button", { name: /./ }));
		const chosen = await until(() => document.querySelector('[role="option"][data-selected]'));
		expect(chosen.textContent).toBe("14:30");
		setLocale("en");
		flushSync();
		expect(chosen.textContent).toMatch(/^2:30\sPM$/);
	});
});

describe("the first day of the week", () => {
	afterEach(() => setLocale("en"));
	const first = (root: ParentNode) => root.querySelector(".ca-cal__head-cell")?.textContent?.trim();

	for (const [locale, day] of [
		["en", "Sun"],
		["en-US", "Sun"],
		["en-GB", "Mon"],
		["pt-BR", "dom."],
		["de", "Mo"],
		["fr", "lun."],
	] as const) {
		it(`is the one of ${locale}`, () => {
			expect(first(render(Calendar, { locale, value: march }).container)).toStartWith(day);
		});
	}

	it("is the prop's when given", () => {
		const { container } = render(Calendar, { locale: "en-US", value: march, weekStartsOn: 1 });
		expect(first(container)).toBe("Mon");
	});

	for (const [name, component, props] of [
		["RangeCalendar", RangeCalendar, { placeholder: march }],
		["DatePicker", DatePicker, { label: "D", value: march }],
		["DateRangePicker", DateRangePicker, { label: "D", value: { start: march, end: march } }],
	] as const) {
		it(`follows the locale in ${name}`, async () => {
			const screen = render(component as never, props as never);
			const open = screen.container.querySelector<HTMLElement>("button");
			if (name !== "RangeCalendar" && open) await click(open);
			const cell = await until(() => document.querySelector(".ca-cal__head-cell"));
			expect(cell.textContent?.trim()).toBe("Sun");
		});
	}
});

describe("segment names", () => {
	afterEach(() => setLocale("en"));
	const names = (root: ParentNode) =>
		[...root.querySelectorAll('[role="spinbutton"]')].map((s) => s.getAttribute("aria-label"));

	it("are in the language of the field", () => {
		setLocale("pt-BR");
		const date = render(DateField, { label: "D", value: march });
		expect(names(date.container)).toEqual(["dia, ", "mês, ", "ano, "]);
		const time = render(TimeField, { label: "T", value: new Time(14, 30) });
		expect(names(time.container)).toEqual(["hora, ", "minuto, "]);
		setLocale("en");
		flushSync();
		expect(names(date.container)).toEqual(["month, ", "day, ", "year, "]);
	});
});
