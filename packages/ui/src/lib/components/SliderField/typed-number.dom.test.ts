import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { fill, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SliderField from "./SliderField.svelte";

describe("SliderField typed value (#2845)", () => {
	it("keeps the value instead of reading a prefix of the text", async () => {
		const onchange = mock();
		const { container } = render(SliderField, { label: "Width", value: 50, max: 5000, onchange });
		const input = container.querySelector("input")!;
		await fill(input, "1.234,5");
		input.dispatchEvent(new FocusEvent("blur"));
		flushSync();
		expect(onchange).not.toHaveBeenCalled();
		expect(input.value).toBe("50");
	});
});
