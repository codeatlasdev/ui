import { describe, expect, it, spyOn } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	fill,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";

const cells = (c: Element) =>
	[...c.querySelectorAll("tbody tr[data-row] td:first-child")].map((td) => td.textContent?.trim());
const ariaSort = (c: Element) => c.querySelector("th[aria-sort]")?.getAttribute("aria-sort");
const day = (context: { getValue(): unknown }) =>
	(context.getValue() as Date).toISOString().slice(0, 10);

const numbers = { columns: [{ accessorKey: "n", header: "N" }], data: [{ n: 9 }, { n: 10 }] };

describe("DataTable sorting by itself", () => {
	it.each([
		["numbers", { accessorKey: "n" }, numbers.data, ["9", "10"]],
		[
			"an accessorFn",
			{ id: "total", accessorFn: (r: any) => r.price * r.count },
			[
				{ price: 5, count: 20 },
				{ price: 40, count: 2 },
			],
			["80", "100"],
		],
		[
			"a nested key in a group column",
			{ id: "group", columns: [{ accessorKey: "a.b", header: "N" }] },
			[{ a: { b: 10 } }, { a: { b: 9 } }],
			["9", "10"],
		],
		[
			"dates",
			{ accessorKey: "at", cell: day },
			[{ at: new Date("2026-02-06T12:00Z") }, { at: new Date("2026-01-01T12:00Z") }],
			["2026-01-01", "2026-02-06"],
		],
		[
			"empty values among numbers",
			{ accessorKey: "n" },
			[{ n: 10 }, { n: null }, { n: -1 }, {}, { n: 9 }],
			["", "", "-1", "9", "10"],
		],
		[
			"numbers mixed with text",
			{ accessorKey: "n" },
			[{ n: "n/a" }, { n: 10 }, { n: "-7" }, { n: -10 }, { n: -5 }],
			["-10", "-5", "10", "-7", "n/a"],
		],
		[
			"text with accents, case and numbers",
			{ accessorKey: "n" },
			[{ n: "Item 10" }, { n: "ítem 9" }, { n: "item 2" }, { n: "Ana" }],
			["Ana", "item 2", "ítem 9", "Item 10"],
		],
	])("orders %s", async (_, column, data, ascending) => {
		const columns = [{ header: "N", ...column }];
		const { container } = render(DataTable, { columns, data, sortableHeaders: true });
		const header = byRole(container, "button", { name: "N", exact: true });
		await click(header);
		expect([ariaSort(container), cells(container)]).toEqual(["ascending", ascending]);
		await click(header);
		expect([ariaSort(container), cells(container)]).toEqual(["descending", ascending.toReversed()]);
	});

	it("keeps the order of `data` for names equal but for case and accents", async () => {
		const names = ["Joao", "João", "joao"];
		const { container } = render(DataTable, {
			columns: [{ accessorKey: "name", header: "Name" }],
			data: ["Rui", ...names, "Bia"].map((name) => ({ name })),
			sortableHeaders: true,
		});
		const header = byRole(container, "button", { name: "Name", exact: true });
		await click(header);
		expect(cells(container)).toEqual(["Bia", ...names, "Rui"]);
		await click(header);
		expect(cells(container)).toEqual(["Rui", ...names, "Bia"]);
	});

	it.each(["joao", "João"])("finds João and joao by %s", async (query) => {
		const { container } = render(DataTable, {
			columns: [{ accessorKey: "name", header: "Name" }],
			data: [{ name: "João" }, { name: "Bia" }, { name: "joao" }],
		});
		await fill(container.querySelector("input")!, query);
		expect(cells(container)).toEqual(["João", "joao"]);
	});

	it("starts with `defaultSorting` until the user sorts", async () => {
		const defaultSorting = [{ id: "n", desc: true }];
		const { container } = render(DataTable, { ...numbers, sortableHeaders: true, defaultSorting });
		expect([ariaSort(container), cells(container)]).toEqual(["descending", ["10", "9"]]);
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(byRole(container, "button", { name: "N", exact: true }));
		expect([ariaSort(container), cells(container)]).toEqual(["ascending", ["9", "10"]]);

		const controlled = render(DataTable, { ...numbers, globalFilter: "", defaultSorting });
		expect(ariaSort(controlled.container)).toBeUndefined();
		expect(cells(controlled.container)).toEqual(["9", "10"]);
	});

	it("shows `defaultSorting` in the sort select of phone cards", () => {
		const mq = spyOn(window, "matchMedia").mockReturnValue({
			matches: true,
			addEventListener: () => {},
			removeEventListener: () => {},
		} as unknown as MediaQueryList);
		const { container } = render(DataTable, {
			...numbers,
			defaultSorting: [{ id: "n", desc: true }],
		});
		expect(container.querySelector<HTMLSelectElement>(".ca-datatable__sort select")?.value).toBe(
			"n:desc"
		);
		mq.mockRestore();
	});
});
