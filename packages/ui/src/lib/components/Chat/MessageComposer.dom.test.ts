import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	checkA11y,
	fill,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import MessageComposer from "./MessageComposer.svelte";

stubPopoverApi();

const people = [
	{ id: 1, label: "maria" },
	{ id: 2, label: "joao" },
];

// #1832: a 4096 limit is far from every normal message; the counter appears (and describes the field) only near it.
describe("MessageComposer counter", () => {
	const setup = (props: Record<string, unknown> = {}) => {
		const screen = render(MessageComposer, { maxLength: 100, ...props } as never);
		const field = screen.container.querySelector("textarea") as HTMLTextAreaElement;
		const count = () => screen.container.querySelector(".ca-composer__count");
		return { field, count };
	};

	it("shows no counter far from the limit, and one near it", async () => {
		const { field, count } = setup();
		await fill(field, "hello");
		expect(count()).toBeNull();
		expect(field.getAttribute("aria-describedby")).toBeNull();
		await fill(field, "x".repeat(95));
		expect(count()?.textContent).toContain("95/100");
		expect(field.getAttribute("aria-describedby")).toBe(count()?.id ?? "");
	});

	it("showCount shows it from the first character, or never", async () => {
		const always = setup({ showCount: true });
		await fill(always.field, "hi");
		expect(always.count()?.textContent).toContain("2/100");
		const never = setup({ showCount: false });
		await fill(never.field, "x".repeat(99));
		expect(never.count()).toBeNull();
	});
});

// #1832: a team inbox writes replies to the customer and internal notes; the two must not look alike.
describe("MessageComposer note tone", () => {
	it("names the send button for a note and marks the root", async () => {
		const screen = render(MessageComposer, { tone: "note" } as never);
		const field = screen.container.querySelector("textarea") as HTMLTextAreaElement;
		await fill(field, "internal");
		const send = screen.container.querySelector(".ca-composer__btn--send") as HTMLElement;
		expect(send.getAttribute("aria-label")).toBe("Save note");
		expect(screen.container.querySelector(".ca-composer")?.getAttribute("data-tone")).toBe("note");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("sendLabel names the button in any tone", async () => {
		const screen = render(MessageComposer, { sendLabel: "Reply to Maria" } as never);
		await fill(screen.container.querySelector("textarea") as HTMLTextAreaElement, "ok");
		const send = screen.container.querySelector(".ca-composer__btn--send") as HTMLElement;
		expect(send.getAttribute("aria-label")).toBe("Reply to Maria");
	});
});

// #1882: on a tap, WebKit blurs the field before the synthetic mouse events, so the list closed and the click
// on the option landed on nothing. The order here is WebKit's: pointerdown, blur, click.
describe("MessageComposer suggestions", () => {
	it("a tap on an option inserts it even when the field blurs first", async () => {
		let value = "";
		const screen = render(MessageComposer, {
			triggers: [{ char: "@", items: () => people }],
			get value() {
				return value;
			},
			set value(v: string) {
				value = v;
			},
		} as never);
		const field = screen.container.querySelector("textarea") as HTMLTextAreaElement;
		await fill(field, "hi @ma");
		const option = await until(() => document.querySelector<HTMLElement>("[role=option]"));
		option.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
		field.blur();
		await Promise.resolve();
		option.click();
		await until(() => field.value === "hi @maria " || null);
		expect(field.value).toBe("hi @maria ");
		expect(document.activeElement).toBe(field);
	});

	it("ArrowDown then Enter inserts the second option", async () => {
		const screen = render(MessageComposer, {
			triggers: [{ char: "@", items: () => people }],
		} as never);
		const field = screen.container.querySelector("textarea") as HTMLTextAreaElement;
		await fill(field, "@");
		await until(() => document.querySelector("[role=option]"));
		await press(field, "ArrowDown");
		expect(field.getAttribute("aria-activedescendant")).toBe(
			document.querySelectorAll("[role=option]")[1].id
		);
		await press(field, "Enter");
		await until(() => field.value === "@joao " || null);
		expect(field.value).toBe("@joao ");
	});

	it("Escape closes the list and it stays closed for that trigger", async () => {
		const screen = render(MessageComposer, {
			triggers: [{ char: "@", items: () => people }],
		} as never);
		const field = screen.container.querySelector("textarea") as HTMLTextAreaElement;
		await fill(field, "@m");
		await until(() => document.querySelector("[role=option]"));
		await press(field, "Escape");
		await fill(field, "@ma");
		await new Promise((r) => setTimeout(r, 0));
		expect(document.querySelector("[role=option]")).toBeNull();
		await fill(field, "@ma @");
		expect(await until(() => document.querySelector("[role=option]"))).toBeTruthy();
	});

	it("a late answer to an older query is dropped", async () => {
		let slow: (v: typeof people) => void = () => {};
		const items = (q: string) =>
			q === "m" ? new Promise<typeof people>((r) => (slow = r)) : [people[1]];
		const screen = render(MessageComposer, { triggers: [{ char: "@", items }] } as never);
		const field = screen.container.querySelector("textarea") as HTMLTextAreaElement;
		await fill(field, "@m");
		await fill(field, "@j");
		await until(() => document.querySelector("[role=option]"));
		slow(people);
		await new Promise((r) => setTimeout(r, 0));
		expect(
			[...document.querySelectorAll("[role=option]")].map((o) => o.textContent?.trim())
		).toEqual(["joao"]);
	});

	it("a blur with no press on the list still closes it", async () => {
		const screen = render(MessageComposer, {
			triggers: [{ char: "@", items: () => people }],
		} as never);
		const field = screen.container.querySelector("textarea") as HTMLTextAreaElement;
		await fill(field, "@");
		await until(() => document.querySelector("[role=option]"));
		field.blur();
		await until(() => (document.querySelector("[role=option]") ? null : true));
		expect(field.getAttribute("aria-controls")).toBeNull();
	});
});

// Chrome lays a growing field out twice, and the smaller size in between scrolled the messages above it by a line.
it("keeps its height from the key press until the text is in", () => {
	const { container } = render(MessageComposer, { label: "Message" } as never);
	const field = container.querySelector("textarea") as HTMLTextAreaElement;
	Object.defineProperty(field, "offsetHeight", { value: 82 });
	field.dispatchEvent(new Event("beforeinput", { bubbles: true }));
	expect(field.style.minBlockSize || field.style.getPropertyValue("min-block-size")).toBe("82px");
	field.dispatchEvent(new Event("input", { bubbles: true }));
	expect(field.style.minBlockSize || field.style.getPropertyValue("min-block-size")).toBe("");
});
