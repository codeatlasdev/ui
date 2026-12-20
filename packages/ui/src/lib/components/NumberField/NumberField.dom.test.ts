import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import NumberField from "./NumberField.svelte";

// #1826: `id` and `autofocus` belong to the input, as in TextField, so `label for`, FormErrorSummary links
// (`#qty`) and a dialog's first-field focus reach the control. Both input modes (native number, `locale` text).
describe("NumberField id and autofocus", () => {
	for (const locale of [undefined, "pt-BR"]) {
		it(`${locale ? "text" : "number"} mode: id and autofocus are the input's`, () => {
			const screen = render(NumberField, {
				id: "qty",
				label: "Quantity",
				autofocus: true,
				error: "Too many",
				locale,
			});
			const input = document.getElementById("qty");
			expect(input?.tagName).toBe("INPUT");
			expect(input?.hasAttribute("autofocus")).toBe(true);
			expect(screen.container.querySelector("label")?.htmlFor).toBe("qty");
			expect(input?.getAttribute("aria-describedby")).toBe("qty-err");
		});
	}
});
