import { describe, expect, it } from "bun:test";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import DataTable from "./DataTable.svelte";

type Row = { name: string };
const columns = [{ accessorKey: "name", header: "Name" }];

describe("DataTable drag out (#2723)", () => {
	it("drags a row with its own data, through rowAttributes alone", () => {
		const { container } = render(DataTable, {
			columns,
			data: [{ name: "Ana" }, { name: "Bia" }],
			rowAttributes: (row: Row) => ({
				draggable: true,
				ondragstart: (e: DragEvent) => e.dataTransfer?.setData("text/plain", row.name),
			}),
		});
		const row = container.querySelectorAll<HTMLElement>("tbody tr[data-row]")[1]!;
		expect(row.getAttribute("draggable")).toBe("true");
		const sent: Record<string, string> = {};
		const event = new Event("dragstart", { bubbles: true });
		Object.defineProperty(event, "dataTransfer", {
			value: { setData: (type: string, value: string) => (sent[type] = value) },
		});
		row.dispatchEvent(event);
		expect(sent).toEqual({ "text/plain": "Bia" });
	});
});
