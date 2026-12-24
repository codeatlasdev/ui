import { describe, expect, it } from "bun:test";
import { parseValue, writeValue } from "../../src/lib/components/DataTable/spreadsheet-model.ts";

describe("table cell numbers by locale (#2845)", () => {
	it("reads thousands separators of the locale", () => {
		expect(parseValue("1.500", "number", "pt-BR")).toEqual({ ok: true, value: 1500 });
		expect(parseValue("1.234,56", "number", "pt-BR")).toEqual({ ok: true, value: 1234.56 });
		expect(parseValue("1,500", "number", "en-US")).toEqual({ ok: true, value: 1500 });
	});

	it("reads back what an edit or a copy writes", () => {
		for (const locale of ["en-US", "pt-BR", "de-CH", "fr-FR"])
			for (const n of [1.125, -0.5, 1500, 1234567.891])
				expect(parseValue(writeValue(n, locale), "number", locale)).toEqual({ ok: true, value: n });
	});
});
