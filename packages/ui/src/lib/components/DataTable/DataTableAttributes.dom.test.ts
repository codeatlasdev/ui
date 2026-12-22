import { describe, expect, it, spyOn } from "bun:test";
import { checkA11y, click, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";

type Row = { name: string; total: number; state: string };
const data: Row[] = [{ name: "Ana", total: 10, state: "late" }];
const columns = [
	{ accessorKey: "name", header: "Name", meta: { class: "who" } },
	{ accessorKey: "total", header: "Total", meta: { class: "num" } },
];

function setup() {
	const calls: string[] = [];
	const view = render(DataTable, {
		columns,
		data,
		onRowClick: () => calls.push("own"),
		rowAttributes: (r: Row) => ({
			class: "late-row",
			"data-state": r.state,
			tabindex: -1,
			onclick: () => calls.push("app"),
		}),
	});
	return { ...view, calls };
}

describe("DataTable column class and row attributes (#2383)", () => {
	it("puts `meta.class` on header and body cells, and the attributes on the row", async () => {
		const { container, calls } = setup();
		expect(container.querySelector("th.num")?.textContent).toContain("Total");
		expect(container.querySelector("td.num")?.textContent?.trim()).toBe("10");
		const row = container.querySelector("tbody tr[data-row]")!;
		expect(row.getAttribute("data-state")).toBe("late");
		expect(row.classList.contains("late-row")).toBe(true);
		expect(row.classList.contains("ca-datatable__row--clickable")).toBe(true);
		// The component's own attributes win; both click handlers run.
		expect(row.getAttribute("tabindex")).toBe("0");
		await click(row);
		expect(calls).toEqual(["app", "own"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("does the same on a phone card", async () => {
		const mq = spyOn(window, "matchMedia").mockReturnValue({
			matches: true,
			addEventListener: () => {},
			removeEventListener: () => {},
		} as unknown as MediaQueryList);
		const { container, calls } = setup();
		const card = container.querySelector("li[data-row]")!;
		expect(card.getAttribute("data-state")).toBe("late");
		expect(card.classList.contains("late-row")).toBe(true);
		expect(card.classList.contains("ca-datatable__card")).toBe(true);
		expect(card.querySelector(".ca-datatable__card-title.who")?.textContent).toContain("Ana");
		expect(card.querySelector(".ca-datatable__card-field.num dd")?.textContent).toBe("10");
		await click(card);
		expect(calls).toEqual(["app", "own"]);
		mq.mockRestore();
	});
});
