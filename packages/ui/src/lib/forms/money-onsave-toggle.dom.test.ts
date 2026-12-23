import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import {
	click,
	fill,
	press,
	render,
	until,
} from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import MaskedField from "./MaskedField.svelte";
import MoneyInput from "./MoneyInput.svelte";

const saved = (onsave: ReturnType<typeof mock>) =>
	onsave.mock.calls.map((c) => (c as unknown[])[0]);

describe("onsave on MoneyInput and MaskedField (#2694)", () => {
	it("the sign button saves the signed amount", async () => {
		const onsave = mock(async () => {});
		const screen = render(MoneyInput, {
			label: "Balance",
			value: 0,
			allowNegative: true,
			onsave,
		} as never);
		const input = screen.container.querySelector("input")!;
		await fill(input, "50");
		input.blur();
		flushSync();
		await until(() => onsave.mock.calls.length === 1);
		await click(screen.getByRole("button", { name: /negative/i }));
		expect(saved(onsave)).toEqual([50, -50]);
	});

	it("MaskedField does not save a value validate refuses", async () => {
		const onsave = mock(async () => {});
		const screen = render(MaskedField, {
			label: "Code",
			mask: (v: string) => v,
			validate: (v: string) => (v.length < 3 ? "Too short" : undefined),
			onsave,
		} as never);
		const input = screen.container.querySelector("input")!;
		await fill(input, "ab");
		await press(input, "Enter");
		input.blur();
		flushSync();
		expect(onsave).not.toHaveBeenCalled();
		expect(screen.container.textContent).toContain("Too short");
		await fill(input, "abc");
		await press(input, "Enter");
		expect(saved(onsave)).toEqual(["abc"]);
	});
});
