import { describe, expect, it } from "bun:test";
import { render } from "svelte/server";
import DataTable from "./DataTable.svelte";

describe("DataTable SSR", () => {
	it("server HTML starts with `defaultSorting`", () => {
		const { body } = render(DataTable, {
			props: {
				columns: [{ accessorKey: "name", header: "Name" }],
				data: [{ name: "Ana" }, { name: "Bia" }],
				defaultSorting: [{ id: "name", desc: true }],
			},
		});
		expect(body).toContain('aria-sort="descending"');
		expect(body.indexOf("Bia")).toBeLessThan(body.indexOf("Ana"));
	});
});
