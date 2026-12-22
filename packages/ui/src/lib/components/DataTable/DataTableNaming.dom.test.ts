import { describe, expect, it, spyOn } from "bun:test";
import {
	byRole,
	checkA11y,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";

type Row = { id: string; name: string; a: string; b: string; c: string; d: string };
const data: Row[] = [{ id: "r0", name: "Ana", a: "a1", b: "b1", c: "c1", d: "d1" }];
const columns = [
	{ id: "mark", header: "Mark", cell: () => "*" },
	{ accessorKey: "name", header: "Name" },
];
const rowActions = () => [{ label: "Edit", onSelect: () => {} }];
const rowId = (r: Row) => r.id;

const phone = () =>
	spyOn(window, "matchMedia").mockReturnValue({
		matches: true,
		addEventListener: () => {},
		removeEventListener: () => {},
	} as unknown as MediaQueryList);

describe("DataTable row names (#2384)", () => {
	it("uses `rowLabel` for the menu, grip and checkbox", async () => {
		const { container } = render(DataTable, {
			columns,
			data,
			rowActions,
			rowId,
			selected: [],
			onReorder: () => {},
			rowLabel: (r: Row) => `Client ${r.name}`,
		});
		byRole(container, "button", { name: "Actions: Client Ana", exact: true });
		byRole(container, "button", { name: "Move Client Ana", exact: true });
		byRole(container, "checkbox", { name: "Select Client Ana", exact: true });
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("skips a display column instead of naming the row by its index", () => {
		const { container } = render(DataTable, { columns, data, rowActions });
		expect(byRole(container, "button", { name: "Actions: Ana", exact: true })).toBeDefined();
	});

	it("prefers the card title column", () => {
		const { container } = render(DataTable, {
			columns: [
				{ accessorKey: "a", header: "A" },
				{ accessorKey: "name", header: "Name", meta: { mobile: "title" } },
			],
			data,
			rowActions,
		});
		expect(byRole(container, "button", { name: "Actions: Ana", exact: true })).toBeDefined();
	});

	it("titles the phone sheet with the same name", async () => {
		const mq = phone();
		const { container } = render(DataTable, { columns, data, rowActions });
		container
			.querySelector("li[data-row]")!
			.dispatchEvent(new Event("contextmenu", { bubbles: true, cancelable: true }));
		const title = () => document.querySelector("dialog h2")?.textContent?.trim();
		expect(await until(title)).toBe("Ana");
		mq.mockRestore();
	});

	it("shows `cardMetaLimit` metas on a card", () => {
		const mq = phone();
		const { container } = render(DataTable, {
			columns: ["name", "a", "b", "c", "d"].map((k) => ({ accessorKey: k, header: k })),
			data,
			cardMetaLimit: 4,
		});
		expect(container.querySelectorAll(".ca-datatable__card > dl dt")).toHaveLength(4);
		mq.mockRestore();
	});
});
