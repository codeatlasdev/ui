import { describe, expect, it } from "bun:test";
import { render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import TableState from "./TableState.test.svelte";

const legacy = {
	params: ["filters"],
	read: (p: URLSearchParams) => ({ filters: JSON.parse(p.get("filters")!) }),
};

function open(search: string) {
	history.replaceState(null, "", `/orders${search}`);
	let table: any;
	render(TableState, { legacy, expose: (t: unknown) => (table = t) });
	return table;
}

describe("useTableState with an app's old URLs (#2706)", () => {
	it("reads them at once and writes today's params, dropping the old one", async () => {
		const table = open(`?tab=all&filters=${encodeURIComponent('{"status":["paid","late"]}')}`);
		expect(table.input.filters).toEqual({ status: ["paid", "late"] });
		table.setFilter("status", ["late"]);
		await until(() => !location.search.includes("filters") || null);
		expect(location.search).toBe("?tab=all&status=late");
	});

	it("keeps a comma inside a value, and reads untyped filters", () => {
		const status = (value: unknown) =>
			open(`?filters=${encodeURIComponent(JSON.stringify({ status: value }))}`).input.filters
				.status;
		expect(status("paid")).toEqual(["paid"]);
		expect(status("paid,late")).toEqual(["paid", "late"]);
		expect(status([1, null, 2])).toEqual(["1", "2"]);
		expect(status([])).toBeUndefined();
		expect(status(["ACME, Inc", "50%2C"])).toEqual(["ACME, Inc", "50%2C"]);
	});

	it("ignores an old param it cannot read, or that today's replaces", () => {
		expect(open("?filters=nonsense").input.filters).toEqual({});
		const old = encodeURIComponent('{"status":["paid"]}');
		expect(open(`?status=late&filters=${old}`).input.filters.status).toEqual(["late"]);
	});
});

// A router that writes JSON quotes a string which would parse as JSON: `?search="1234"`.
const quoted = {
	params: ["filters", "search"],
	read: (p: URLSearchParams) => {
		const text = p.get("search") ?? "";
		return {
			filters: JSON.parse(p.get("filters") ?? "{}"),
			search: text.startsWith('"') ? JSON.parse(text) : text || undefined,
		};
	},
};

describe("useTableState with quoted search links (#2706)", () => {
	it("unquotes an old search and leaves today's alone", () => {
		const read = (search: string) => {
			history.replaceState(null, "", `/orders${search}`);
			let table: any;
			render(TableState, { legacy: quoted, expose: (t: unknown) => (table = t) });
			return table.props.globalFilter;
		};
		expect(read("?search=%221234%22")).toBe("1234");
		expect(read("?search=1234")).toBe("1234");
		expect(read("?search=ana&status=paid")).toBe("ana");
	});
});

describe("useTableState after the first change (#2707)", () => {
	it("no longer reads today's URL as an old one", async () => {
		history.replaceState(null, "", "/orders");
		let table: any;
		render(TableState, { legacy: quoted, expose: (t: unknown) => (table = t) });
		table.props.onGlobalFilterChange('"1234"');
		await until(() => location.search.includes("1234") || null);
		expect(table.props.globalFilter).toBe('"1234"');
	});
});
