import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Combobox from "./Combobox.svelte";

describe("Combobox option with a color field (#2702)", () => {
	it("draws no swatch: color is a Select option", () => {
		const { container } = render(Combobox, {
			inline: true,
			label: "Team",
			options: [{ value: "a", label: "Alpha", color: "#f00" }],
		} as never);
		expect(container.querySelector('[role="option"]')).not.toBeNull();
		expect(container.querySelector(".ca-option-swatch")).toBeNull();
	});
});
