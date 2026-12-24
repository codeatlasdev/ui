import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	checkA11y,
	fill,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./MentionField.test.svelte";
import { type Mention, shiftMentions } from "./mentions.js";

stubPopoverApi();

const people = [
	{ id: "u1", label: "maria" },
	{ id: "u2", label: "joao" },
];
const options = () => [...document.querySelectorAll<HTMLElement>("[role=option]")];
const open = () => until(() => document.querySelector("[role=option]"));

function setup(props: Record<string, unknown> = {}) {
	const state = { value: "", mentions: [] as Mention[] };
	const screen = render(Harness, {
		label: "Comment",
		triggers: [{ char: "@", items: () => people }],
		onstate: (next: typeof state) => Object.assign(state, next),
		...props,
	} as never);
	const field = screen.container.querySelector("textarea") as HTMLTextAreaElement;
	return { ...screen, state, field };
}

// #2495: mentions in a plain form field.
describe("MentionField", () => {
	it("picks with the keyboard and keeps the id and offsets", async () => {
		const { field, state, container } = setup();
		await fill(field, "hi @");
		await open();
		expect(field.getAttribute("aria-expanded")).toBeNull();
		expect(field.getAttribute("aria-controls")).toBe(
			(document.querySelector("[role=listbox]") as HTMLElement).id
		);
		expect(await checkA11y(container)).toHaveNoViolations();
		await press(field, "ArrowDown");
		expect(field.getAttribute("aria-activedescendant")).toBe(options()[1].id);
		await press(field, "Tab");
		await until(() => state.mentions.length === 1 || null);
		expect(field.value).toBe("hi @joao ");
		expect(state.mentions).toEqual([{ id: "u2", label: "joao", trigger: "@", start: 3, end: 8 }]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("moves a mention with edits before it and drops one that is edited", async () => {
		const { field, state } = setup();
		await fill(field, "@");
		await open();
		await press(field, "Enter");
		await until(() => state.mentions.length === 1 || null);
		await fill(field, "Hello, @maria ");
		expect(state.mentions[0]).toMatchObject({ id: "u1", start: 7, end: 13 });
		await fill(field, "Hello, @mara ");
		expect(state.mentions).toEqual([]);
	});

	it("Escape closes only the list", async () => {
		let outer = 0;
		const { field, container } = setup();
		container.addEventListener("keydown", (e) => (e as KeyboardEvent).key === "Escape" && outer++);
		await fill(field, "@");
		await open();
		await press(field, "Escape");
		await until(() => (options().length === 0 ? true : null));
		expect(outer).toBe(0);
	});

	it("leaves Enter alone during an IME composition", async () => {
		const { field } = setup();
		await fill(field, "@");
		await open();
		await press(field, "Enter", { isComposing: true });
		expect(field.value).toBe("@");
	});

	it("stops at maxMentions and says so", async () => {
		const { field, state, container } = setup({ maxMentions: 1 });
		await fill(field, "@");
		await open();
		await press(field, "Enter");
		await until(() => state.mentions.length === 1 || null);
		await fill(field, "@maria @");
		await new Promise((r) => setTimeout(r, 0));
		expect(options()).toHaveLength(0);
		expect(container.textContent).toContain("up to 1");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("takes a two character trigger for template variables", async () => {
		const { field } = setup({
			triggers: [
				{ char: "{{", items: () => [{ id: "name", label: "Name" }], insert: () => "{{name}} " },
			],
		});
		await fill(field, "Hi {{na");
		await open();
		await press(field, "Enter");
		await until(() => field.value === "Hi {{name}} " || null);
		expect(field.value).toBe("Hi {{name}} ");
	});
});

describe("shiftMentions", () => {
	const at = (start: number, end: number) => ({ id: 1, label: "a", trigger: "@", start, end });
	it("keeps what is before the edit, shifts what is after, drops what it touches", () => {
		const text = "@a mid @b";
		const ms = [at(0, 2), at(7, 9)];
		expect(shiftMentions(text, "@a middle @b", ms)).toEqual([at(0, 2), at(10, 12)]);
		expect(shiftMentions(text, "x @a mid @b", ms)).toEqual([at(2, 4), at(9, 11)]);
		expect(shiftMentions(text, "@a mid @", ms)).toEqual([at(0, 2)]);
		expect(shiftMentions(text, "", ms)).toEqual([]);
	});
});
