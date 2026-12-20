import { describe, expect, it } from "bun:test";
import { toCsv, toJson } from "../../src/lib/utils/export.js";

describe("toCsv", () => {
	it("infers columns from the first row and quotes per RFC 4180", () => {
		const csv = toCsv([
			{ name: 'Ana "A"', note: "a,b", multi: "l1\nl2" },
			{ name: "Bo", note: "", multi: "x" },
		]);
		expect(csv).toBe('name,note,multi\r\n"Ana ""A""","a,b","l1\nl2"\r\nBo,,x\r\n');
	});

	it("honours explicit columns (order, header label, value getter)", () => {
		const csv = toCsv(
			[{ domain: "a.com", price: 12 }],
			[
				{ key: "price", header: "Price (USD)" },
				{ key: "domain", header: "Domain", value: (r) => r.domain.toUpperCase() },
			]
		);
		expect(csv).toBe("Price (USD),Domain\r\n12,A.COM\r\n");
	});

	it("neutralises spreadsheet formulas (CSV injection)", () => {
		const csv = toCsv([{ a: "=HYPERLINK(1)", b: "+1", c: "-2", d: "@SUM", e: "ok" }]);
		expect(csv).toBe("a,b,c,d,e\r\n'=HYPERLINK(1),'+1,'-2,'@SUM,ok\r\n");
	});

	it("keeps real negative numbers as numbers", () => {
		expect(toCsv([{ n: -2.5 }])).toBe("n\r\n-2.5\r\n");
	});

	it("serialises null/undefined as empty and booleans/dates as text", () => {
		const csv = toCsv([{ a: null, b: undefined, c: true, d: new Date("2026-01-02T03:04:05Z") }]);
		expect(csv).toBe("a,b,c,d\r\n,,true,2026-01-02T03:04:05.000Z\r\n");
	});

	it("emits only the header for no rows when columns are given", () => {
		expect(toCsv([], [{ key: "a" }])).toBe("a\r\n");
	});
});

describe("toJson", () => {
	it("pretty-prints the rows, restricted to the given columns", () => {
		expect(toJson([{ a: 1, b: 2 }], [{ key: "a" }])).toBe('[\n  {\n    "a": 1\n  }\n]');
	});
	it("returns all fields without columns", () => {
		expect(JSON.parse(toJson([{ a: 1, b: 2 }]))).toEqual([{ a: 1, b: 2 }]);
	});
});

// Row types declared with `interface` have no implicit index signature; they must still be accepted.
describe("interface row types", () => {
	interface ApiKey {
		id: string;
		name: string;
		createdAt: string;
	}
	const keys: ApiKey[] = [{ id: "k1", name: "CI", createdAt: "2026-01-02" }];

	it("toCsv and toJson accept them, with `key` checked against keyof T", () => {
		expect(toCsv(keys, [{ key: "name", header: "Nome" }])).toBe("Nome\r\nCI\r\n");
		expect(JSON.parse(toJson(keys, [{ key: "id" }]))).toEqual([{ id: "k1" }]);
		// @ts-expect-error "nope" is not a field of ApiKey
		toCsv(keys, [{ key: "nope" }]);
	});
});

// #1138: a CSV for a Brazilian spreadsheet needs `;` between fields and a decimal comma (Excel pt-BR reads
// `,` as the decimal mark and `;` as the list separator), plus a UTF-8 BOM to pick the encoding.
describe("toCsv with a locale", () => {
	const rows = [{ item: "Café; com leite", price: 12.5, qty: -3, note: 'diz "oi"', when: "2,5 h" }];

	it("pt-BR: `;` between fields, decimal comma, quotes fields with `;` or quotes", () => {
		expect(toCsv(rows, undefined, { locale: "pt-BR" })).toBe(
			'item;price;qty;note;when\r\n"Café; com leite";12,5;-3;"diz ""oi""";2,5 h\r\n'
		);
	});

	it("en keeps `,` and the decimal point", () => {
		expect(toCsv([{ a: 1.5, b: "x" }], undefined, { locale: "en-US" })).toBe("a,b\r\n1.5,x\r\n");
	});

	it("bom prepends a UTF-8 byte order mark; delimiter overrides the locale's", () => {
		const csv = toCsv([{ a: 1.5, b: "x;y" }], undefined, {
			locale: "pt-BR",
			bom: true,
			delimiter: "\t",
		});
		expect(csv).toBe("﻿a\tb\r\n1,5\tx;y\r\n");
	});

	it("keeps formula neutralisation and real negative numbers", () => {
		expect(toCsv([{ a: "=1+1", n: -0.25 }], undefined, { locale: "pt-BR" })).toBe(
			"a;n\r\n'=1+1;-0,25\r\n"
		);
	});
});
