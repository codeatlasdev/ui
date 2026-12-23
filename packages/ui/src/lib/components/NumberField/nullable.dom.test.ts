import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { fill, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import NumberField from "./NumberField.svelte";

describe("NumberField nullable={false} (#2700)", () => {
	for (const locale of [undefined, "pt-BR"])
		it(`restores the last number when cleared (${locale ?? "native"})`, async () => {
			const onchange = mock();
			const { container } = render(NumberField, {
				label: "Days",
				value: 5,
				nullable: false,
				min: 1,
				locale,
				onchange,
			} as never);
			const input = container.querySelector("input")!;
			input.focus();
			await fill(input, "");
			input.blur();
			flushSync();
			expect(input.value).toBe("5");
			expect(onchange).not.toHaveBeenCalled();
		});
});
