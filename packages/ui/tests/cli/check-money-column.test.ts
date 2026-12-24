import { describe, expect, it } from "bun:test";
import { buildCatalog } from "../../src/cli/check/catalog.ts";
import { checkSource } from "../../src/cli/check/source.ts";
import { verdict } from "../../src/cli/check/verdict.ts";

// #2743: a column of money in a `SimpleTable` that starts at the left.
const component = (name: string) => ({ name, import: "@codeatlasdev/ui", props: [], snippets: [] });
const catalog = buildCatalog({
	manifest: {
		components: ["SimpleTable", "TableRow", "TableSortHeader"].map(component),
		exports: [],
	},
	parts: { components: [] },
	packageExports: ["."],
});
const found = (table: string) =>
	checkSource(
		"a.svelte",
		`<script>import { SimpleTable, TableRow, TableSortHeader, formatCurrency } from "@codeatlasdev/ui";</script>\n<SimpleTable>${table}</SimpleTable>`,
		catalog,
		{ guard: false }
	).filter((f) => f.rule === "hand-format");

const each = (th: string, td: string) =>
	`<thead><tr><th>Name</th>${th}</tr></thead><tbody>{#each rows as r (r.id)}<tr><td>{r.name}</td>${td}</tr>{/each}</tbody>`;
const price = "<td>{formatCurrency(r.price)}</td>";

describe("money column (#2743)", () => {
	it("reports a formatted column that starts at the left", () => {
		const [f, ...more] = found(each("<th>Price</th>", price));
		expect(more).toEqual([]);
		expect(`${f?.measured}: ${f?.fix}`).toBe(
			'Column "Price" holds money and starts at the left: add class="num" to its <th> and every <td>.'
		);
	});

	it("is advisory: listed, never failing the run", () => {
		const findings = found(each("<th>Price</th>", price));
		expect(verdict({ files: ["a.svelte"], findings, errors: [] }, { strict: true }).code).toBe(0);
	});

	it.each([
		["literals", "<th>Price</th>", "R$ 89,90", "US$ 10.00"],
		["a td without num", '<th class="num">Price</th>', "€ 5", "€ 6"],
	])("reports %s", (_, th, a, b) => {
		const table = `<thead><tr>${th}</tr></thead><tbody><tr><td>${a}</td></tr><tr><td>${b}</td></tr></tbody>`;
		expect(found(table)).toHaveLength(1);
	});

	it("reads TableRow and useFormat() as well", () => {
		const table =
			"<thead><tr><TableSortHeader>Price</TableSortHeader></tr></thead><tbody>{#each rows as r}<TableRow><td>{fmt.formatCurrency(r.price)}</td></TableRow>{/each}</tbody>";
		expect(found(table)).toHaveLength(1);
		expect(
			found(
				table
					.replace("<TableSortHeader>", '<TableSortHeader align="end">')
					.replace("<td>", '<td class="num">')
			)
		).toEqual([]);
	});

	it.each([
		[
			"aligned",
			each('<th class="num">Price</th>', '<td class="num">{formatCurrency(r.price)}</td>'),
		],
		["a mixed column", each("<th>Price</th>", `${price}</tr><tr><td>x</td><td>{r.note}</td>`)],
		[
			"one static cell",
			"<thead><tr><th>Price</th></tr></thead><tbody><tr><td>R$ 1</td></tr></tbody>",
		],
		[
			"a cell with more than money",
			each("<th>Price</th>", "<td>{formatCurrency(r.price)} / month</td>"),
		],
		[
			"cells with their own style",
			each(
				'<th class="x">Price</th>',
				'<td style="text-align: end">{formatCurrency(r.price)}</td>'
			),
		],
		[
			"colspan rows",
			'<thead><tr><th>Price</th></tr></thead><tbody><tr><td colspan="2">R$ 1</td></tr><tr><td colspan="2">R$ 2</td></tr></tbody>',
		],
	])("leaves %s alone", (_, table) => {
		expect(found(table)).toEqual([]);
	});

	it("judges only a SimpleTable", () => {
		const src = `<table><tbody><tr><td>R$ 1</td></tr><tr><td>R$ 2</td></tr></tbody></table>`;
		expect(checkSource("a.svelte", src, catalog, { guard: false })).toEqual([]);
	});
});
