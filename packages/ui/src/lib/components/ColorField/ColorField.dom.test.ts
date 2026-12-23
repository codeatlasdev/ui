import { describe, expect, it } from "bun:test";
import { fill, press, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import ColorField from "./ColorField.svelte";

describe("the native picker of ColorField (#2789)", () => {
	it("starts on the colour of the field and follows what is typed", async () => {
		const { container } = render(ColorField, { label: "Brand", value: "#0f766e" });
		const picker = container.querySelector<HTMLInputElement>('input[type="color"]');
		const field = container.querySelector(".ca-tf__input") as HTMLInputElement;
		expect(picker?.value).toBe("#0f766e");
		await fill(field, "#d9480f");
		await press(field, "Enter");
		field.dispatchEvent(new Event("change", { bubbles: true }));
		field.blur();
		await new Promise((resolve) => requestAnimationFrame(resolve));
		expect(picker?.value).toBe("#d9480f");
	});
});
