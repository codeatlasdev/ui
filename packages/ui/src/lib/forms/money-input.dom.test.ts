import { describe, expect, it } from "bun:test";
import { checkA11y, fill, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import MoneyInput from "./MoneyInput.svelte";

function setup(props: Record<string, unknown>) {
	const seen: (number | null)[] = [];
	const screen = render(MoneyInput, {
		label: "Discount",
		onchange: (cents: number | null) => void seen.push(cents),
		...props,
	});
	const input = screen.container.querySelector("input")!;
	const blur = () => input.dispatchEvent(new FocusEvent("blur"));
	return { screen, input, seen, blur };
}

describe.each(["fill", "typed"] as const)("MoneyInput empty value, entry=%s (#2323)", (entry) => {
	it("null stays an empty field with its placeholder", async () => {
		const { screen, input, seen, blur } = setup({ value: null, entry });
		blur();
		await screen.rerender({});
		expect(input.value).toBe("");
		expect(input.placeholder).toContain("0,00");
		expect(seen).toEqual([]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("typing 0 emits 0 and clearing emits null", async () => {
		const { input, seen, blur } = setup({ value: null, entry });
		await fill(input, "0");
		expect(seen.at(-1)).toBe(0);
		await fill(input, "");
		blur();
		expect(seen.at(-1)).toBeNull();
		expect(input.value).toBe("");
	});

	it("nullable clears a saved amount to null", async () => {
		const { input, seen } = setup({ value: 500, nullable: true, entry });
		await fill(input, "");
		expect(seen.at(-1)).toBeNull();
		expect(input.value).toBe("");
	});

	it("a number field that never saw null still clears to 0", async () => {
		const { input, seen } = setup({ value: 500, entry });
		await fill(input, "");
		expect(seen.at(-1)).toBe(0);
	});

	it("a value set to null from outside empties the field", async () => {
		const { screen, input } = setup({ value: 500, entry });
		await screen.rerender({ value: null });
		expect(input.value).toBe("");
	});
});

describe("MoneyInput backspace on an empty-capable fill field (#2323)", () => {
	it("goes 5 cents, zero, then empty", async () => {
		const { input, seen } = setup({ value: null });
		await fill(input, "5");
		await fill(input, input.value.slice(0, -1));
		expect(seen.at(-1)).toBe(0);
		await fill(input, input.value.slice(0, -1));
		expect(seen.at(-1)).toBeNull();
		expect(input.value).toBe("");
	});
});
