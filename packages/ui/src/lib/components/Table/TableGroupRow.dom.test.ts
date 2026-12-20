import { describe, expect, it } from "bun:test";
import {
	byRole,
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Groups from "./TableGroups.test.svelte";

const rows = (root: ParentNode) =>
	[...root.querySelectorAll("tbody tr:not(.ca-table-group) td:first-child")].map(
		(td) => td.textContent
	);

describe("TableGroupRow count and collapse (#1821)", () => {
	it("names each group with its count and toggles its rows", async () => {
		const { container } = render(Groups, {});
		const maria = byRole(container, "button", { name: "Maria 2" });
		expect(maria.getAttribute("aria-expanded")).toBe("true");
		expect(byRole(container, "button", { name: "Ana 1" })).toBeTruthy();
		expect(rows(container)).toEqual(["Acme", "Globex", "Initech"]);
		await click(maria);
		expect(maria.getAttribute("aria-expanded")).toBe("false");
		await until(() => rows(container).length === 1 || undefined);
		expect(rows(container)).toEqual(["Initech"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("cards mode captions the cells of a row, never the group head", async () => {
		const { container } = render(Groups, {});
		const cell = await until(() => container.querySelector<HTMLElement>("tbody td[data-label]"));
		expect(cell.dataset.label).toBe("Deal");
		const heads = [...container.querySelectorAll<HTMLElement>("tr.ca-table-group > th")];
		expect(heads).toHaveLength(2);
		expect(heads.map((th) => th.dataset.label)).toEqual([undefined, undefined]);
	});
});
