import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Combobox from "../Combobox/Combobox.svelte";
import Select from "./Select.svelte";

stubPopoverApi();

const options = [
	{ value: "a", label: "Basic", description: "1 seat" },
	{ value: "b", label: "Team" },
];
const option = createRawSnippet<[{ option: { label: string }; selected: boolean }]>((args) => ({
	render: () => `<span>${args().selected ? "on" : "off"}:${args().option.label}</span>`,
}));

// #2369: a second line and custom row content, with the same names on both list pickers.
for (const [name, Component, block] of [
	["Select", Select, "ca-sel"],
	["Combobox", Combobox, "ca-combobox"],
] as const) {
	describe(`${name} option content`, () => {
		const open = async (props: Record<string, unknown>) => {
			const screen = render(Component as typeof Select, {
				label: "Plan",
				options,
				value: "a",
				...props,
			});
			await click(screen.container.querySelector<HTMLElement>(`.${block}__trigger`) as HTMLElement);
			return screen;
		};

		it("draws the description under the label, as part of the option's name", async () => {
			const screen = await open({});
			const row = byRole(document.body, "option", { name: "Basic 1 seat" });
			expect(row.querySelector(`.${block}__item-description`)?.textContent).toBe("1 seat");
			expect(screen.container.querySelector(`.${block}__trigger`)?.textContent).not.toContain(
				"1 seat"
			);
			expect(await checkA11y(document.body)).toHaveNoViolations();
		});

		it("the option snippet replaces the row; the trigger keeps the label", async () => {
			const screen = await open({ option });
			const rows = [...document.body.querySelectorAll('[role="option"]')];
			expect(rows.map((r) => r.textContent?.trim())).toEqual(["on:Basic", "off:Team"]);
			expect(screen.container.querySelector(`.${block}__trigger`)?.textContent).toContain("Basic");
		});
	});
}
