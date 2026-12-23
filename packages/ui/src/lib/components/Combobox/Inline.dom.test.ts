import { describe, expect, it, mock } from "bun:test";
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
