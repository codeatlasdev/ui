import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import RadioGroup from "../RadioGroup/RadioGroup.svelte";
import CheckboxGroup from "./CheckboxGroup.svelte";

const items = [
	{ value: "full", label: "Full screen", meta: "R$ 90", description: "The whole TV" },
	{ value: "bar", label: "Bottom bar", meta: "R$ 40" },
	{ value: "side", label: "Side panel", disabledReason: "Sold out" },
];
const text = (el: Element, attr: string) =>
	(el.getAttribute(attr) ?? "")
		.split(" ")
		.map((id) => document.getElementById(id)?.textContent)
		.join(" | ");

describe("option cards (#2719)", () => {
	it("takes several, keeps the item order and submits them", async () => {
		const onchange = mock();
		const { container } = render(CheckboxGroup, {
			items,
			variant: "cards",
			name: "format",
			"aria-label": "Formats",
			onchange,
		} as never);
		const boxes = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
		await click(boxes[1]!);
		await click(boxes[0]!);
		flushSync();
		expect(onchange.mock.calls.at(-1)?.[0]).toEqual(["full", "bar"]);
		const form = document.createElement("form");
		form.append(container.firstElementChild!);
		document.body.append(form);
		expect(new FormData(form).getAll("format")).toEqual(["full", "bar"]);
	});

	it("names a card by its title; price, description and reason describe it", async () => {
		const { container } = render(CheckboxGroup, {
			items,
			variant: "cards",
			"aria-label": "Formats",
		} as never);
		const [full, , side] = [...container.querySelectorAll("input")];
		expect(text(full!, "aria-labelledby")).toBe("Full screen");
		expect(text(full!, "aria-describedby")).toBe("R$ 90 | The whole TV");
		expect(side!.disabled).toBe(true);
		expect(text(side!, "aria-describedby")).toBe("Sold out");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("single choice cards take the same meta and reason", () => {
		const { container } = render(RadioGroup, {
			items,
			variant: "cards",
			"aria-label": "Format",
		} as never);
		const side = container.querySelectorAll("input")[2]!;
		expect(side.disabled).toBe(true);
		expect(text(side, "aria-describedby")).toBe("Sold out");
		expect(container.textContent).toContain("R$ 40");
	});

	it("the list variant submits the values too", async () => {
		const { container } = render(CheckboxGroup, {
			items,
			name: "format",
			value: ["bar"],
			"aria-label": "Formats",
		} as never);
		const form = document.createElement("form");
		form.append(container.firstElementChild!);
		document.body.append(form);
		expect(new FormData(form).getAll("format")).toEqual(["bar"]);
	});

	it("the list variant says why too", async () => {
		const { container } = render(CheckboxGroup, { items, "aria-label": "Formats" } as never);
		expect(text(container.querySelectorAll("input")[2]!, "aria-describedby")).toBe("Sold out");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
