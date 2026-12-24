import { describe, expect, it, mock } from "bun:test";
import { flushSync } from "svelte";
import { checkA11y, fill, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import NumberField from "./NumberField.svelte";
import { parseNumber } from "./number-text.js";

const LOCALES = ["en-US", "pt-BR", "de-DE", "de-CH", "fr-FR", "es-ES", "en-IN", "ar-EG", "it-CH"];

/** What typing `text` key by key and leaving the field gives. */
async function typed(text: string, props: Record<string, unknown> = {}) {
	const onchange = mock();
	const view = render(NumberField, {
		label: "Weight",
		locale: "pt-BR",
		value: null,
		onchange,
		...props,
	} as never);
	const input = view.container.querySelector("input")!;
	input.focus();
	for (let i = 1; i <= text.length; i++) await fill(input, text.slice(0, i));
	input.blur();
	flushSync();
	return { ...view, input, last: onchange.mock.calls.at(-1)?.[0] as number | null | undefined };
}

describe("NumberField locale separators (#2845)", () => {
	for (const [text, value] of [
		["1.500", 1500],
		["1.234,56", 1234.56],
		["12.000,5", 12000.5],
		["045.000", 45000],
		["-1.234,5", -1234.5],
		["2,", 2],
		["2.5", 2.5],
		["0,500", 0.5],
		["1.234.567", 1234567],
	] as const)
		it(`typed ${text} is ${value}`, async () => {
			expect((await typed(text)).last).toBe(value);
		});

	it("reads a pasted number whole, with a currency format too", async () => {
		const onchange = mock();
		const { container } = render(NumberField, {
			label: "Price",
			locale: "pt-BR",
			format: { style: "currency", currency: "BRL" },
			value: null,
			onchange,
		} as never);
		const input = container.querySelector("input")!;
		input.focus();
		await fill(input, "R$\u00a01.234,56");
		expect(onchange.mock.calls.at(-1)?.[0]).toBe(1234.56);
	});

	for (const text of ["1,2,3", "12.34.5", "abc", "1234.567"])
		it(`keeps ${text} visible with an error and no number`, async () => {
			const view = await typed(text, { name: "w" });
			expect(view.input.value).toBe(text);
			expect(view.last ?? null).toBeNull();
			expect(view.input.getAttribute("aria-invalid")).toBe("true");
			expect(view.input.validity.customError).toBe(true);
			expect(view.container.textContent).toContain("Enter a valid number");
			expect(await checkA11y(view.container)).toHaveNoViolations();
		});

	it("reads back what every locale writes", () => {
		let seed = 7;
		const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
		for (const locale of LOCALES) {
			const written = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
			for (let i = 0; i < 300; i++) {
				const n = Number(((random() - 0.3) * 10 ** Math.floor(random() * 10)).toFixed(i % 4));
				const text = written.format(n);
				expect([locale, text, parseNumber(text, locale)]).toEqual([locale, text, n || 0]);
			}
		}
	});
});
