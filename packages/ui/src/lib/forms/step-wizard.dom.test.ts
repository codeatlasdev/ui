import { describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import { click, fill, render, until } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import type { StepForm, StepFormOptions } from "./step-form.svelte.ts";
import Harness from "./step-wizard.test.svelte";

function setup(min?: number) {
	const options = {
		steps: [
			{ id: "first", label: "Name", kind: "text", required: false },
			{
				id: "items",
				label: "Items",
				kind: "list",
				min,
				fields: [
					{ id: "name", label: "Item" },
					{ id: "qty", label: "Qty", type: "number", default: "1" },
				],
			},
			{ id: "note", label: "Note", kind: "text", required: false },
		],
	} satisfies StepFormOptions;
	const screen = render(Harness, { options });
	const form = screen.exports.form as StepForm;
	form.jumpTo(1);
	flushSync();
	const button = (name: string) => click(screen.getByRole("button", { name, exact: true }));
	const input = (i = 0) =>
		screen.container.querySelectorAll<HTMLInputElement>(".ca-step-list input")[i];
	const add = async (name: string) => {
		await fill(input(), name);
		await button("Add item");
	};
	return { form, screen, button, input, add };
}
const names = (items: unknown) => (items as { name: string }[]).map((it) => it.name);

describe("StepWizard list step and its open item (#2322)", () => {
	it("Continue adds the item being typed", async () => {
		const { form, button, input, add } = setup();
		await add("A");
		await button("+ Add another item");
		await fill(input(), "B");
		await button("Continue");
		expect(names(form.values.items)).toEqual(["A", "B"]);
		expect(form.index).toBe(2);
	});

	it("an incomplete open item keeps the step and says why", async () => {
		const { form, screen, button, input, add } = setup();
		await add("A");
		await button("+ Add another item");
		await fill(input(1), "3");
		await button("Continue");
		expect(form.index).toBe(1);
		expect(screen.getByRole("alert").textContent).toContain("Item");
		expect(input(1).value).toBe("3");
	});

	it("Continue saves a change to an item", async () => {
		const { form, button, input, add } = setup();
		await add("A");
		await button("Change item 1");
		await fill(input(), "A2");
		await button("Continue");
		expect(names(form.values.items)).toEqual(["A2"]);
	});

	it("an untouched item form adds nothing", async () => {
		const { form, button, add } = setup();
		await add("A");
		await button("+ Add another item");
		await button("Continue");
		expect(names(form.values.items)).toEqual(["A"]);
		expect(form.index).toBe(2);
	});

	it("Back keeps the open item for the way back, without adding it", async () => {
		const { form, button, input, add } = setup();
		await add("A");
		await button("Change item 1");
		await fill(input(), "A2");
		await button("Back");
		expect(names(form.values.items)).toEqual(["A"]);
		await button("Continue");
		expect((await until(() => input())).value).toBe("A2");
		await button("Save item");
		expect(names(form.values.items)).toEqual(["A2"]);
	});

	it("an added item short of min is kept and the count is asked for", async () => {
		const { form, screen, button, input } = setup(2);
		await fill(input(), "A");
		await button("Continue");
		expect(names(form.values.items)).toEqual(["A"]);
		expect(screen.getByRole("alert").textContent).toContain("2");
	});

	it("reset drops the open item", async () => {
		const { form, button, input } = setup();
		await fill(input(), "A");
		await button("Back");
		form.reset();
		await button("Continue");
		expect((await until(() => input())).value).toBe("");
	});
});

describe("StepList: a way out of the open item (#2322)", () => {
	it("Discard drops a half-filled new item and returns to the list", async () => {
		const { form, screen, button, input, add } = setup();
		await add("A");
		await button("+ Add another item");
		await fill(input(1), "3");
		await button("Discard");
		expect(screen.queryByRole("button", { name: "Add item" })).toBeNull();
		await button("Continue");
		expect(names(form.values.items)).toEqual(["A"]);
		expect(form.index).toBe(2);
	});

	it("Discard keeps an item as it was before the change", async () => {
		const { form, button, input, add } = setup();
		await add("A");
		await button("Change item 1");
		await fill(input(), "A2");
		await button("Discard");
		expect(names(form.values.items)).toEqual(["A"]);
	});

	it("Discard empties the first item of a list, and is absent while untouched", async () => {
		const { screen, button, input } = setup(0);
		expect(screen.queryByRole("button", { name: "Discard" })).toBeNull();
		await fill(input(), "A");
		await button("Discard");
		expect(input().value).toBe("");
		expect(screen.queryByRole("button", { name: "Discard" })).toBeNull();
	});
});
