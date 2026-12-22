import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Chip from "./Chip.svelte";
import ChipRow from "./ChipRow.svelte";

// #2372: the drawn height is measured in a browser; here, the hooks that carry it.
describe("Chip size lg", () => {
	it("chip and row carry the lg modifier", async () => {
		const chip = render(Chip, { label: "In stock", size: "lg", onclick: () => {} });
		expect(chip.getByRole("button").classList.contains("ca-chip--lg")).toBe(true);
		expect(await checkA11y(chip.container)).toHaveNoViolations();
		const row = render(ChipRow, {
			label: "Filters",
			size: "lg",
			children: createRawSnippet(() => ({ render: () => "<span>x</span>" })),
		});
		expect(row.getByRole("group").classList.contains("ca-chip-row--lg")).toBe(true);
	});
});
