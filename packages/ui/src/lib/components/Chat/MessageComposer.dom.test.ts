import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { fill, press, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import MessageComposer from "./MessageComposer.svelte";

// happy-dom has no Popover API: no-op stubs let the suggestion list open, removed after this file so no other
// file's popovers start entering the layer stack.
const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
const stubbed = ["showPopover", "hidePopover"].filter((name) => !(name in proto));
beforeAll(() => {
	for (const name of stubbed) proto[name] = () => {};
});
afterAll(() => {
	for (const name of stubbed) delete proto[name];
});

const people = [
	{ id: 1, label: "maria" },
	{ id: 2, label: "joao" },
];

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
