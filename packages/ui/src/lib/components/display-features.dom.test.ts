import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { CalendarDate } from "@internationalized/date";
import { createRawSnippet } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { setLocale } from "../i18n/state.svelte.ts";
import { toast } from "../stores/toast.svelte.ts";
import { targetStanding } from "../utils/target-standing.ts";
import Card from "./Card/Card.svelte";
import Chip from "./Chip/Chip.svelte";
import CountdownRing from "./CountdownRing/CountdownRing.svelte";
import PeriodStepper from "./Date/PeriodStepper.svelte";
import DropdownMenuItem from "./DropdownMenu/DropdownMenuItem.svelte";
import EmptyState from "./EmptyState/EmptyState.svelte";
import Heading from "./Heading/Heading.svelte";
import Progress from "./Progress/Progress.svelte";
import Section from "./Section/Section.svelte";
import Text from "./Text/Text.svelte";
import Timeline from "./Timeline/Timeline.svelte";

const snip = (html: string) => createRawSnippet(() => ({ render: () => html }));
afterEach(() => {
	for (const item of [...toast.items]) toast.remove(item.id);
});

describe("Section header (#2484)", () => {
	it("labels the section with its title, count and description", async () => {
		const { container } = render(Section, {
			title: "Members",
			count: 1200,
			description: "People with access",
			actions: snip("<button>Invite</button>"),
		});
		expect(byRole(container, "region", { name: /Members 1,200/ })).toBeTruthy();
		expect(container.querySelector("h5")?.textContent).toContain("Members");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("Card (#2443, #2549)", () => {
	it("is a button named by its title and described by its body", async () => {
		let runs = 0;
		const { container } = render(Card, {
			title: "Blank",
			onclick: () => runs++,
			pressable: true,
			children: snip("<span>Start from empty</span>"),
		});
		const button = byRole(container, "button", { name: "Blank" });
		await click(button);
		expect(runs).toBe(1);
		const body = document.getElementById(button.getAttribute("aria-describedby")!);
		expect(body?.textContent).toBe("Start from empty");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("stays a div with an onclick and no pressable, as in 5.2", () => {
		const { container } = render(Card, { title: "T", description: "D", onclick: () => {} });
		expect(container.querySelector(".ca-card")?.tagName).toBe("DIV");
		expect(container.querySelector(".ca-card__description")?.textContent).toBe("D");
	});
});

describe("Chip count and hint (#2445)", () => {
	it("reads them as part of the name", () => {
		const { container } = render(Chip, {
			label: "Open",
			count: 0,
			hint: "2 days",
			onclick: () => {},
		});
		expect(byRole(container, "button", { name: /Open\s*2 days\s*0/ })).toBeTruthy();
	});
});

describe("DropdownMenuItem href (#2587)", () => {
	it("is a link with the menuitem role, and no link when disabled", async () => {
		for (const disabled of [false, true]) {
			const one = render(DropdownMenuItem, {
				href: "/orders/42",
				disabled,
				children: snip("<span>Open</span>"),
			});
			const el = one.container.querySelector('[role="menuitem"]')!;
			expect([el.tagName, el.getAttribute("href")]).toEqual(["A", disabled ? null : "/orders/42"]);
			one.unmount();
		}
	});
});

describe("Timeline limit (#2595)", () => {
	const items = [{ label: "a" }, { label: "b" }, { label: "c" }];

	it("hides the rest behind one button that keeps focus", async () => {
		const { container } = render(Timeline, { items, limit: 1 });
		const more = byRole(container, "button", { name: "Show 2 more" });
		expect(container.querySelectorAll("li")).toHaveLength(1);
		more.focus();
		await click(more);
		expect(container.querySelectorAll("li")).toHaveLength(3);
		expect(more.getAttribute("aria-expanded")).toBe("true");
		expect(document.activeElement).toBe(more);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("draws no button when everything fits", () => {
		expect(render(Timeline, { items, limit: 3 }).container.querySelector("button")).toBeNull();
	});
});

describe("toast.loading (#2530)", () => {
	it("stays until a call with its id replaces it in place", () => {
		const id = toast.loading("Sending 1 of 3");
		toast.show("other");
		expect([toast.items[0].duration, toast.items[0].loading]).toEqual([0, true]);
		toast.success("Sent", { id });
		expect(toast.items.map((t) => [t.message, !!t.loading])).toEqual([
			["Sent", false],
			["other", false],
		]);
	});
});

describe("target standing (#2734)", () => {
	it("says success, warning or neutral against the pace", () => {
		expect(targetStanding(100, 100, 50)).toBe("ahead");
		expect(targetStanding(40, 100, 50)).toBe("behind");
		expect(targetStanding(46, 100, 50, 0.9)).toBe("on-pace");
		expect(targetStanding(10, 100)).toBe("on-pace");
		expect(targetStanding(10, 0, 50)).toBe("on-pace");
	});

	it("colours a ring and says the status", () => {
		const { container } = render(Progress, {
			shape: "ring",
			value: 40,
			max: 100,
			expected: 50,
			label: "Sales",
		});
		const bar = byRole(container, "progressbar", { name: "Sales" });
		expect(bar.getAttribute("data-tone")).toBe("warning");
		expect(bar.getAttribute("aria-valuetext")).toBe("40 of 100, behind pace");
		const fine = render(Progress, { value: 60, expected: 50, label: "Calls" });
		expect(fine.container.querySelector(".ca-progress")?.getAttribute("data-tone")).toBe("neutral");
	});
});

describe("PeriodStepper (#2511)", () => {
	beforeEach(() => setLocale("en"));

	it("steps inside its bounds and names each button", async () => {
		const seen: string[] = [];
		const { container } = render(PeriodStepper, {
			value: new CalendarDate(2026, 2, 14),
			minValue: new CalendarDate(2026, 1, 20),
			maxValue: new CalendarDate(2026, 3, 1),
			onchange: (d: CalendarDate) => seen.push(d.toString()),
		});
		const previous = byRole(container, "button", { name: "Previous month" }) as HTMLButtonElement;
		const next = byRole(container, "button", { name: "Next month" }) as HTMLButtonElement;
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(next);
		expect([seen.at(-1), next.disabled]).toEqual(["2026-03-01", true]);
		await click(previous);
		await click(previous);
		expect([seen.at(-1), previous.disabled]).toEqual(["2026-01-01", true]);
		expect(container.querySelector(".ca-period__label")?.textContent).toBe("January 2026");
	});

	it("opens the matching picker from the label", async () => {
		const { container } = render(PeriodStepper, {
			granularity: "day",
			value: new CalendarDate(2026, 2, 14),
		});
		await click(container.querySelector<HTMLElement>(".ca-period__label")!);
		expect(await until(() => document.querySelector("[data-ca-day]"))).toBeTruthy();
	});
});

describe("Text and Heading (#2483)", () => {
	it("keeps the whole string whatever cuts it", () => {
		for (const truncate of ["start", "middle", "end"] as const) {
			const { container } = render(Text, {
				truncate,
				children: snip("<b>/a/very/long/path.ts</b>"),
			});
			expect(container.textContent?.trim()).toBe("/a/very/long/path.ts");
		}
	});

	it("marks tone and clamp, and only an unsized heading follows a pane", () => {
		const text = render(Text, { tone: "muted", lines: 3 }).container
			.firstElementChild as HTMLElement;
		expect([
			text.dataset.tone,
			text.dataset.lines,
			text.style.getPropertyValue("--ca-x-lines"),
		]).toEqual(["muted", "many", "3"]);
		const auto = (size?: "h1") =>
			render(Heading, { level: 1, size }).container.querySelector("h1")!.hasAttribute("data-auto");
		expect([auto(), auto("h1")]).toEqual([true, false]);
	});
});

describe("EmptyState scene by default (#2826)", () => {
	const scene = (props: object) =>
		render(EmptyState, { title: "x", ...props }).container.querySelector("[data-scene]");

	it("is there for the theme to show, except in a row, bare or with scene={false}", () => {
		expect(scene({})?.getAttribute("data-scene")).toBe("inbox");
		for (const off of [{ bare: true }, { size: "row" }, { scene: false }])
			expect(scene(off)).toBeNull();
	});
});

describe("CountdownRing format (#2440)", () => {
	it("writes the time with it", () => {
		const { container } = render(CountdownRing, { seconds: 45, format: (s: number) => `${s}s` });
		expect(container.querySelector(".ca-countdown__text")?.textContent?.trim()).toBe("45s");
	});
});
