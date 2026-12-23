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

	it("ignores an old param it cannot read", () => {
		expect(open("?filters=nonsense").input.filters).toEqual({});
	});
});
