import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import {
	click,
	fill,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import NumberField from "./NumberField.svelte";

const saved = (onsave: ReturnType<typeof mock>) =>
	onsave.mock.calls.map((c) => (c as unknown[])[0]);

describe("NumberField onsave (#2694)", () => {
	it("saves from the step buttons, the field unfocused", async () => {
		const onsave = mock(async () => {});
		const screen = render(NumberField, { label: "Days", value: 5, onsave } as never);
		await click(screen.getByRole("button", { name: /increase/i }));
		expect(saved(onsave)).toEqual([6]);
	});

	it("Enter saves the number held to max, never the typed one", async () => {
		const onsave = mock(async () => {});
		const screen = render(NumberField, { label: "Days", value: 5, max: 100, onsave } as never);
		const input = screen.container.querySelector("input")!;
		await fill(input, "500");
		await press(input, "Enter");
		input.blur();
		flushSync();
		expect(saved(onsave)).toEqual([100]);
		expect(input.value).toBe("100");
	});

	it("a refused save marks the input and describes it", async () => {
		const screen = render(NumberField, {
			label: "Days",
			value: 5,
			description: "Working days",
			onsave: async () => false,
		} as never);
		const input = screen.container.querySelector("input")!;
		await fill(input, "7");
		await press(input, "Enter");
		await until(() => screen.queryByRole("button", { name: "Try again" }));
		expect(input.getAttribute("aria-invalid")).toBe("true");
		const described = input
			.getAttribute("aria-describedby")!
			.split(" ")
			.map((id) => document.getElementById(id)?.textContent);
		expect(described).toContain("Working days");
		expect(described).toHaveLength(2);
	});
});

describe("NumberField nullable={false} (#2703)", () => {
	for (const locale of [undefined, "pt-BR"]) {
		it(`Enter shows the number again, ${locale ?? "native"}`, async () => {
			const screen = render(NumberField, {
				label: "Days",
				value: 5,
				nullable: false,
				locale,
				name: "days",
			} as never);
			const input = screen.container.querySelector("input")!;
			await fill(input, "");
			await press(input, "Enter");
			expect(input.value).toBe("5");
		});
	}

	it("Escape restores an emptied field with onsave", async () => {
		const screen = render(NumberField, {
			label: "Days",
			value: 5,
			nullable: false,
			onsave: async () => {},
		} as never);
		const input = screen.container.querySelector("input")!;
		await fill(input, "");
		await press(input, "Escape");
		expect(input.value).toBe("5");
	});
});
