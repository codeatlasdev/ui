import { describe, expect, it, mock } from "bun:test";
import { tick } from "svelte";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Combobox from "./Combobox.svelte";

stubPopoverApi();

async function open(props: Record<string, unknown> = {}) {
	const onchange = mock();
	const screen = render(Combobox, {
		label: "Tags",
		multiple: true,
		creatable: true,
		createSeparators: [","],
		options: [{ value: "br", label: "Brazil" }],
		value: [],
		onchange,
		...props,
	});
	await click(screen.container.querySelector<HTMLElement>(".ca-combobox__trigger") as HTMLElement);
	const input = document.body.querySelector("input[role=combobox]") as HTMLInputElement;
	const type = async (text: string, init: InputEventInit = {}) => {
		input.value = text;
		input.dispatchEvent(new InputEvent("input", { bubbles: true, ...init }));
		await tick();
	};
	const value = () => onchange.mock.calls.at(-1)?.[0];
	return { input, type, value, alert: () => document.body.querySelector("[role=alert]") };
}

// #2373: a separator commits the typed tag.
describe("Combobox createSeparators", () => {
	it("typing `a,` adds the tag and clears the query", async () => {
		const c = await open();
		await c.type("a,");
		expect(c.value()).toEqual(["a"]);
		expect(c.input.value).toBe("");
	});

	it("pasted text is split, and a known label selects its option", async () => {
		const c = await open();
		await c.type("x, brazil,y", { inputType: "insertFromPaste" });
		expect(c.value()).toEqual(["x", "br", "y"]);
		expect(c.input.value).toBe("");
	});

	it("a refused tag keeps its text and shows why", async () => {
		const c = await open({ validateCreate: (v: string) => (v === "bad" ? "Too bad" : undefined) });
		await c.type("ok,bad,");
		expect(c.value()).toEqual(["ok"]);
		expect(c.input.value).toBe("bad");
		expect(c.alert()?.textContent).toBe("Too bad");
		await c.type("bad2");
		expect(c.alert()).toBeNull();
	});

	it("an IME composition commits only when it ends", async () => {
		const c = await open();
		await c.type("a,", { isComposing: true });
		expect(c.value()).toBeUndefined();
		c.input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
		await tick();
		expect(c.value()).toEqual(["a"]);
	});

	it("without the prop a comma is ordinary text", async () => {
		const c = await open({ createSeparators: undefined });
		await c.type("a,");
		expect(c.value()).toBeUndefined();
		expect(c.input.value).toBe("a,");
	});
});
