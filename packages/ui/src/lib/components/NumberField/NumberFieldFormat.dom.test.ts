import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import NumberField from "./NumberField.svelte";

// #2368: input attributes, and a formatted display while the field is not focused.
describe("NumberField placeholder, enterkeyhint and format", () => {
	for (const locale of [undefined, "pt-BR"]) {
		it(`${locale ? "text" : "number"} mode: placeholder and enterkeyhint are the input's`, () => {
			const screen = render(NumberField, {
				label: "Weight",
				placeholder: "0",
				enterkeyhint: "next",
				locale,
			});
			const input = screen.container.querySelector("input") as HTMLInputElement;
			expect(input.getAttribute("placeholder")).toBe("0");
			expect(input.getAttribute("enterkeyhint")).toBe("next");
			expect(screen.container.querySelector(".ca-nf")?.hasAttribute("enterkeyhint")).toBe(false);
		});
	}

	it("formats while not focused, edits plain, submits plain, keeps a number", async () => {
		const onchange = mock();
		const screen = render(NumberField, {
			label: "Weight",
			name: "kg",
			locale: "pt-BR",
			value: 1234.5,
			format: { minimumFractionDigits: 1 },
			onchange,
		});
		const input = screen.container.querySelector("input.ca-nf__input") as HTMLInputElement;
		const sent = () => screen.container.querySelector<HTMLInputElement>('[name="kg"]')?.value;
		expect(input.value).toBe("1.234,5");
		expect(sent()).toBe("1234,5");
		input.dispatchEvent(new FocusEvent("focus"));
		flushSync();
		expect(input.value).toBe("1234,5");
		input.value = "2000,25";
		input.dispatchEvent(new InputEvent("input", { bubbles: true }));
		input.dispatchEvent(new FocusEvent("blur"));
		flushSync();
		expect(onchange.mock.calls.at(-1)?.[0]).toBe(2000.25);
		expect(input.value).toBe("2.000,25");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
