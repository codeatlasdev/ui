import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import {
	checkA11y,
	fill,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import NumberField from "../components/NumberField/NumberField.svelte";
import MoneyInput from "./MoneyInput.svelte";

const focus = (el: HTMLElement) => {
	el.focus();
	flushSync();
};
const blur = async (el: HTMLElement) => {
	el.blur();
	flushSync();
	await Promise.resolve();
};

describe("onsave on money and number fields (#2510)", () => {
	it("MoneyInput saves cents once on Enter then blur, and nothing unchanged", async () => {
		const onsave = mock(async () => {});
		const screen = render(MoneyInput, { label: "Balance", value: 1000, onsave } as never);
		const input = screen.container.querySelector("input")!;
		focus(input);
		await blur(input);
		expect(onsave).not.toHaveBeenCalled();
		focus(input);
		await fill(input, "2500");
		await press(input, "Enter");
		await blur(input);
		expect(onsave.mock.calls.map((c) => (c as unknown[])[0])).toEqual([2500]);
	});

	it("Escape restores the saved amount; a refusal keeps the typed one", async () => {
		const onchange = mock();
		const screen = render(MoneyInput, {
			label: "Balance",
			value: 1000,
			entry: "typed",
			onchange,
			onsave: async () => false,
		} as never);
		const input = screen.container.querySelector("input")!;
		focus(input);
		await fill(input, "30");
		await press(input, "Escape");
		flushSync();
		expect(input.value).toContain("10,00");
		expect(onchange.mock.calls.at(-1)?.[0]).toBe(1000);
		await fill(input, "12,5");
		await press(input, "Enter");
		await until(() => screen.queryByRole("button", { name: "Try again" }));
		expect(input.value).toContain("12,50");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("NumberField saves on blur and Escape restores", async () => {
		const onsave = mock(async () => {});
		const screen = render(NumberField, { label: "Days", value: 5, onsave } as never);
		const input = screen.container.querySelector("input")!;
		focus(input);
		await fill(input, "9");
		await press(input, "Escape");
		flushSync();
		expect(input.value).toBe("5");
		await fill(input, "7");
		await blur(input);
		expect(onsave.mock.calls.map((c) => (c as unknown[])[0])).toEqual([7]);
	});
});
