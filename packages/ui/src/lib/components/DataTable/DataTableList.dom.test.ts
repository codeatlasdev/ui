import { describe, expect, it, spyOn } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";

const data = [
	{ name: "Bia", total: 2 },
	{ name: "Ana", total: 10 },
];
const columns = [
	{ accessorKey: "name", header: "Name" },
	{ accessorKey: "total", header: "Total", meta: { align: "end" as const }, footer: "12" },
];
const ends = (c: Element, selector: string) =>
	c.querySelector(selector)!.classList.contains("ca-datatable__end");

describe("DataTable list screen (#2696)", () => {
	it("sorts from a string header only with `sortableHeaders`", async () => {
		const plain = render(DataTable, { columns, data });
		expect(plain.container.querySelector("th button")).toBeNull();
		const { container } = render(DataTable, { columns, data, sortableHeaders: true });
		await click(byRole(container, "button", { name: "Name" }));
		expect(container.querySelector("tbody td")?.textContent?.trim()).toBe("Ana");
		expect(container.querySelector("th")?.getAttribute("aria-sort")).toBe("ascending");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("aligns a column to the end and draws its footer as a totals row", async () => {
		const { container } = render(DataTable, { columns, data });
		for (const cell of ["th:nth-child(2)", "tbody td:nth-child(2)", "tfoot td:nth-child(2)"])
			expect(ends(container, cell)).toBe(true);
		expect(container.querySelector("tfoot")?.textContent?.trim()).toBe("12");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("keeps the totals under the phone cards", async () => {
		const mq = spyOn(window, "matchMedia").mockReturnValue({
			matches: true,
			addEventListener: () => {},
			removeEventListener: () => {},
		} as unknown as MediaQueryList);
		const { container } = render(DataTable, { columns, data });
		const totals = container.querySelector(".ca-datatable__totals")!;
		expect(totals.textContent?.replace(/\s+/g, " ").trim()).toBe("Total12");
		expect(await checkA11y(container)).toHaveNoViolations();
		mq.mockRestore();
	});
});

describe("DataTable totals on phone cards (#2697)", () => {
	it('does not caption the row label: "Total", not "Name: Total"', async () => {
		const mq = spyOn(window, "matchMedia").mockReturnValue({
			matches: true,
			addEventListener: () => {},
			removeEventListener: () => {},
		} as unknown as MediaQueryList);
		const { container } = render(DataTable, {
			columns: [
				{ accessorKey: "name", header: "Name", footer: "Total" },
				{ accessorKey: "amount", header: "Amount", footer: "12" },
			],
			data: [{ name: "Ana", amount: 12 }],
		});
		const captions = [...container.querySelectorAll(".ca-datatable__totals dt")];
		expect(captions.map((dt) => dt.classList.contains("ca-sr-only"))).toEqual([true, false]);
		expect(await checkA11y(container)).toHaveNoViolations();
		mq.mockRestore();
	});
});
