import { describe, expect, it, mock, spyOn } from "bun:test";
import { flushSync } from "svelte";
import {
	checkA11y,
	click,
	fill,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Combobox from "./Combobox.svelte";

const options = [
	{ value: "s", label: "Pequeno", group: "Sizes" },
	{ value: "m", label: "Médio", group: "Sizes" },
];

describe("Combobox inline (#2541)", () => {
	it("keeps the list on the page, searches without accents and picks by keyboard", async () => {
		const onchange = mock();
		const { container } = render(Combobox, {
			inline: true,
			label: "Size",
			name: "size",
			options,
			onchange,
		} as never);
		const input = container.querySelector<HTMLInputElement>('[role="combobox"]')!;
		expect(document.activeElement).not.toBe(input);
		expect(container.querySelector("button[aria-haspopup]")).toBeNull();
		expect(container.querySelectorAll('[role="option"]')).toHaveLength(2);
		await fill(input, "medio");
		await press(input, "Enter");
		flushSync();
		expect(onchange).toHaveBeenCalledWith("m");
		// The pick keeps the text and the list: there is nothing to close.
		expect(input.value).toBe("medio");
		expect(container.querySelector<HTMLInputElement>('input[name="size"]')!.value).toBe("m");
		await press(input, "Escape");
		expect(input.value).toBe("");
		expect(container.querySelectorAll('[role="option"]')).toHaveLength(2);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a disabled list takes no pick", async () => {
		const onchange = mock();
		const { container } = render(Combobox, {
			inline: true,
			label: "Size",
			disabled: true,
			options,
			onchange,
		} as never);
		await click(container.querySelector<HTMLElement>('[role="option"]')!);
		expect(onchange).not.toHaveBeenCalled();
	});
});

describe("Combobox inline, on the page (#2636)", () => {
	it("never scrolls the page to the highlighted option", async () => {
		const scroll = spyOn(HTMLElement.prototype, "scrollIntoView");
		const view = render(Combobox, { inline: true, label: "Size", options } as never);
		await press(view.container.querySelector<HTMLElement>('[role="combobox"]')!, "ArrowDown");
		await view.rerender({ options: [...options] });
		expect(scroll).not.toHaveBeenCalled();
		scroll.mockRestore();
	});

	it("follows the inline prop both ways", async () => {
		const loadOptions = mock(async () => options);
		const view = render(Combobox, { label: "Size", options: [], loadOptions } as never);
		await view.rerender({ inline: true });
		expect(loadOptions).toHaveBeenCalledTimes(1);
		await view.rerender({ inline: false });
		expect(
			view.container.querySelector("button[aria-haspopup]")!.getAttribute("aria-expanded")
		).toBe("false");
	});

	it("names the field by ariaLabel when there is no label", () => {
		const { container } = render(Combobox, { inline: true, ariaLabel: "Size", options } as never);
		expect(container.querySelector('[role="combobox"]')!.getAttribute("aria-label")).toBe("Size");
	});
});
