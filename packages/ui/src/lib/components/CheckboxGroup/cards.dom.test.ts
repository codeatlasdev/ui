import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import RadioGroup from "../RadioGroup/RadioGroup.svelte";
import CheckboxGroup from "./CheckboxGroup.svelte";

const items = [{ value: "side panel", label: "Side panel", meta: "R$ 40", disabledReason: "Sold" }];
const text = (el: Element, attr: string) =>
	(el.getAttribute(attr) ?? "")
		.split(" ")
		.filter(Boolean)
		.map((id) => document.getElementById(id)?.textContent?.trim());

describe("option cards (#2721)", () => {
	for (const [name, Group] of [
		["CheckboxGroup", CheckboxGroup],
		["RadioGroup", RadioGroup],
	] as const) {
		it(`${name}: a value with a space keeps name and description`, () => {
			const { container } = render(Group as typeof RadioGroup, { variant: "cards", items });
			const input = container.querySelector("input")!;
			expect(text(input, "aria-labelledby")).toEqual(["Side panel"]);
			expect(text(input, "aria-describedby")).toEqual(["R$ 40", "Sold"]);
		});
	}

	it("a drawn card still reads its price", () => {
		const item = createRawSnippet(() => ({ render: () => "<span>art</span>" }));
		const { container } = render(CheckboxGroup, { variant: "cards", items, item } as never);
		expect(text(container.querySelector("input")!, "aria-describedby")).toContain("R$ 40");
	});

	it("cards without name submit nothing", () => {
		const { container } = render(CheckboxGroup, {
			variant: "cards",
			items: [{ value: "a", label: "A" }],
			value: ["a"],
		});
		expect(container.querySelector("input")!.getAttribute("name")).toBeNull();
	});

	it("a list row with a space in its value reads its reason", () => {
		const { container } = render(CheckboxGroup, { items });
		expect(text(container.querySelector("input")!, "aria-describedby")).toEqual(["Sold"]);
	});
});
