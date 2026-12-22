import { describe, expect, it } from "bun:test";
import { fill, render } from "../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./phone-field.test.svelte";

function setup() {
	const screen = render(Harness);
	const input = screen.container.querySelector("input")!;
	const bound = () => screen.container.querySelector("output")!.textContent;
	return { input, bound };
}

/** One key at a time at the end of the field, as a person types. */
async function type(input: HTMLInputElement, text: string) {
	for (const key of text) await fill(input, input.value + key);
}

describe("PhoneField and the country code (#2324)", () => {
	it.each([
		["+55 11 98765-4321", "(11) 98765-4321", "+5511987654321"],
		["5511987654321", "(11) 98765-4321", "+5511987654321"],
		["+55 11 3765-4321", "(11) 3765-4321", "+551137654321"],
		["551137654321", "(11) 3765-4321", "+551137654321"],
		["011 98765-4321", "(11) 98765-4321", "+5511987654321"],
		["(55) 98765-4321", "(55) 98765-4321", "+5555987654321"],
		["55987654321", "(55) 98765-4321", "+5555987654321"],
	])("paste %s shows %s", async (pasted, shown, e164) => {
		const { input, bound } = setup();
		await fill(input, pasted);
		expect(input.value).toBe(shown);
		expect(bound()).toBe(e164);
	});

	it("typing +55 by hand does not become the area code", async () => {
		const { input } = setup();
		await type(input, "+55 11987654321");
		expect(input.value).toBe("(11) 98765-4321");
	});

	it("an extra digit typed on an area code 55 number is dropped", async () => {
		const { input } = setup();
		await type(input, "559876543219");
		expect(input.value).toBe("(55) 98765-4321");
	});
});
