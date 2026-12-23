import { describe, expect, it } from "bun:test";
import { flushSync } from "svelte";
import {
	checkA11y,
	click,
	fill,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import { viewport } from "../stores/viewport.svelte.ts";
import type { StepDef, StepForm, StepListField } from "./step-form.svelte.ts";
import Harness from "./step-list-hooks.test.svelte";

const NAME: StepListField = { id: "name", label: "Item" };

function setup(step: Partial<StepDef>) {
	const screen = render(Harness, {
		options: {
			steps: [
				{ id: "items", label: "Items", kind: "list", fields: [NAME], ...step },
				{ id: "note", label: "Note", kind: "text", optional: true },
			],
		},
	});
	const form = screen.exports.form as StepForm;
	const button = (name: string) => click(screen.getByRole("button", { name, exact: true }));
	const input = (i = 0) =>
		screen.container.querySelectorAll<HTMLInputElement>(".ca-step-list input")[i];
	return { form, screen, button, input };
}

describe("StepList hooks (#2438)", () => {
	it("the wizard follows the visual viewport, so the keyboard never covers its footer", async () => {
		// happy-dom has no visual viewport.
		Object.defineProperty(window, "visualViewport", {
			value: Object.assign(new EventTarget(), { height: 500, offsetTop: 0, scale: 1 }),
			configurable: true,
		});
		setup({});
		flushSync();
		expect(await until(() => document.documentElement.style.getPropertyValue("--ca-app-h"))).toBe(
			"500px"
		);
		// The tracker is shared: left running on this fake, it is deaf to the next file's.
		viewport.init()();
		Reflect.deleteProperty(window, "visualViewport");
	});

	it("a pending add locks the form and a rejection keeps the draft", async () => {
		let reject!: (e: Error) => void;
		const { form, screen, button, input } = setup({
			onadd: () => new Promise<void>((_, no) => (reject = no)),
		});
		await fill(input(), "A");
		await button("Add item");
		expect(input().closest("fieldset")!.disabled).toBe(true);
		await button("Continue");
		expect(form.index).toBe(0);
		reject(new Error("Out of stock"));
		await until(() => screen.queryByRole("alert"));
		expect(screen.getByRole("alert").textContent).toContain("Out of stock");
		expect(input().value).toBe("A");
		expect(input().closest("fieldset")!.disabled).toBe(false);
		expect(form.values.items).toEqual([]);
	});

	it("Continue waits for the add, stores what it returns, then moves on", async () => {
		const { form, button, input } = setup({ onadd: async (item) => ({ ...item, id: "s1" }) });
		await fill(input(), "A");
		await button("Continue");
		await until(() => form.index === 1);
		expect(form.values.items).toEqual([{ name: "A", id: "s1" }]);
	});

	it("false from onremove keeps the item", async () => {
		const { form, screen, button, input } = setup({ onremove: () => false });
		await fill(input(), "A");
		await button("Add item");
		await button("Remove item 1");
		expect(form.values.items).toHaveLength(1);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("fields follow the draft and a custom one is required and summarised", async () => {
		const { screen, button, input } = setup({
			fields: (_, draft) =>
				draft.name === "ribbon" ? [NAME, { id: "color", label: "Color", type: "custom" }] : [NAME],
		});
		await fill(input(), "ribbon");
		await button("Add item");
		expect(screen.getByRole("alert").textContent).toContain("Color");
		await button("Color");
		await button("Add item");
		expect(screen.container.textContent).toContain("ribbon · red");
		expect(screen.container.textContent).toContain("row");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("draftExtra reads and writes the draft; optional is marked", async () => {
		const { screen, button, input } = setup({
			fields: [NAME, { id: "qty", label: "Qty", type: "number", optional: true }],
		});
		expect(screen.container.textContent).toContain("Qty (optional)");
		await fill(input(), "A");
		await button("nine for A");
		flushSync();
		expect(input(1).value).toBe("9");
	});

	it("does not send the value of a field that is gone", async () => {
		const added: Record<string, string>[] = [];
		const { button, input } = setup({
			fields: (_, draft) =>
				draft.name === "ribbon" ? [NAME, { id: "color", label: "Color", type: "custom" }] : [NAME],
			onadd: (item) => void added.push(item),
		});
		await fill(input(), "ribbon");
		await button("Color");
		await fill(input(), "paper");
		await button("Add item");
		await until(() => added.length === 1);
		expect(added[0]).toEqual({ name: "paper" });
	});

	it("gives focus back after a rejected add", async () => {
		let reject!: (e: Error) => void;
		const { button, input } = setup({
			onadd: () => new Promise<void>((_, no) => (reject = no)),
		});
		await fill(input(), "A");
		input().focus();
		input().dispatchEvent(
			new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
		);
		flushSync();
		// A browser drops focus from a disabled fieldset; happy-dom does not.
		input().blur();
		reject(new Error("Out of stock"));
		await until(() => document.activeElement === input());
		expect(document.activeElement).toBe(input());
	});
});
