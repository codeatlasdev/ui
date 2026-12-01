import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./DataTableVirtual.test.svelte";

const scroller = (c: Element) =>
	c.querySelector<HTMLElement>(".ca-datatable__scroll") as HTMLElement;
const dataRows = (c: Element) => Array.from(c.querySelectorAll<HTMLElement>("tbody tr[data-row]"));
const titleOf = (tr: Element) => tr.querySelector("td")?.textContent?.trim();
const indexOf = (tr: Element) => Number(tr.getAttribute("aria-rowindex"));
/** Distance between two consecutive rows: the height the window assumes. */
const rowHeight = (c: Element) => {
	const [a, b] = dataRows(c);
	return b.getBoundingClientRect().top - a.getBoundingClientRect().top;
};

describe("DataTable virtualize", () => {
	it("renders a window of 5000 rows, not all of them", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {});
		await expect.poll(() => dataRows(screen.container).length).toBeGreaterThan(8);
		expect(dataRows(screen.container).length).toBeLessThan(60);
		expect(titleOf(dataRows(screen.container)[0])).toBe("Task 1");
		expect(tableOf(screen.container).getAttribute("aria-rowcount")).toBe("5001");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("shows the rows around the scroll position and keeps the full height", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {});
		await expect.poll(() => dataRows(screen.container).length).toBeGreaterThan(8);
		const h = rowHeight(screen.container);
		const box = scroller(screen.container);
		const head = (screen.container.querySelector("thead") as HTMLElement).getBoundingClientRect()
			.height;
		expect(Math.abs(box.scrollHeight - (5000 * h + head))).toBeLessThan(2);
		box.scrollTop = 2000 * h;
		await expect
			.poll(() => titleOf(dataRows(screen.container)[0]))
			.toMatch(/^Task (19[89]\d|200\d)$/);
		const rows = dataRows(screen.container);
		const at = rows.find((tr) => titleOf(tr) === "Task 2001") as HTMLElement;
		expect(at).toBeTruthy();
		expect(Math.abs(at.getBoundingClientRect().top - box.getBoundingClientRect().top)).toBeLessThan(
			h * 2 + head
		);
		expect(rows.length).toBeLessThan(60);
		expect(Math.abs(box.scrollHeight - (5000 * h + head))).toBeLessThan(2);
	});

	it("numbers each rendered row for assistive tech, header first", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {});
		await expect.poll(() => dataRows(screen.container).length).toBeGreaterThan(8);
		expect(indexOf(dataRows(screen.container)[0])).toBe(2);
		const h = rowHeight(screen.container);
		scroller(screen.container).scrollTop = 3000 * h;
		await expect.poll(() => indexOf(dataRows(screen.container)[0])).toBeGreaterThan(2900);
		const row = dataRows(screen.container)[0];
		expect(indexOf(row)).toBe(Number(titleOf(row)?.replace("Task ", "")) + 1);
	});

	it("keeps the header in view and opens the row it shows", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onRowClick = vi.fn();
		const screen = await render(Harness, { props: { onRowClick } });
		await expect.poll(() => dataRows(screen.container).length).toBeGreaterThan(8);
		const box = scroller(screen.container);
		box.scrollTop = 1500 * rowHeight(screen.container);
		await expect.poll(() => indexOf(dataRows(screen.container)[0])).toBeGreaterThan(1400);
		const th = screen.container.querySelector("thead th") as HTMLElement;
		expect(Math.abs(th.getBoundingClientRect().top - box.getBoundingClientRect().top)).toBeLessThan(
			2
		);
		const row = dataRows(screen.container)[6];
		const expected = titleOf(row);
		await userEvent.click(row.querySelector("td") as HTMLElement);
		expect(onRowClick).toHaveBeenCalledTimes(1);
		expect(onRowClick.mock.calls[0][0].title).toBe(expected);
	});

	it("follows a density change: rows get shorter, the height stays right", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { density: "default" } });
		await expect.poll(() => dataRows(screen.container).length).toBeGreaterThan(8);
		const before = rowHeight(screen.container);
		await screen.rerender({ density: "compact" });
		await expect.poll(() => rowHeight(screen.container)).toBeLessThan(before - 4);
		const h = rowHeight(screen.container);
		const head = (screen.container.querySelector("thead") as HTMLElement).getBoundingClientRect()
			.height;
		await expect
			.poll(() => Math.abs(scroller(screen.container).scrollHeight - (5000 * h + head)))
			.toBeLessThan(2);
	});

	it("searches all rows and drops the pages in simple mode", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {});
		await expect.poll(() => dataRows(screen.container).length).toBeGreaterThan(8);
		expect(screen.container.querySelector(".ca-dt-pagination")).toBeNull();
		await userEvent.fill(
			screen.container.querySelector("input[type=search]") as HTMLElement,
			"Task 4999"
		);
		await expect.poll(() => dataRows(screen.container).map(titleOf)).toEqual(["Task 4999"]);
	});

	it("a new search starts again at the top of the results", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {});
		await expect.poll(() => dataRows(screen.container).length).toBeGreaterThan(8);
		const box = scroller(screen.container);
		box.scrollTop = 1500 * rowHeight(screen.container);
		await expect.poll(() => indexOf(dataRows(screen.container)[0])).toBeGreaterThan(1400);
		await userEvent.fill(
			screen.container.querySelector("input[type=search]") as HTMLElement,
			"Task 4"
		);
		await expect.poll(() => box.scrollTop).toBe(0);
		await expect.poll(() => titleOf(dataRows(screen.container)[0])).toBe("Task 4");
	});

	it("keeps the page controls when the server pages the data", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { server: true } });
		await expect.poll(() => dataRows(screen.container).length).toBeGreaterThan(8);
		expect(dataRows(screen.container).length).toBeLessThan(60);
		expect(screen.container.querySelector(".ca-dt-pagination")).not.toBeNull();
	});

	it("bounds the region by default so there is something to scroll", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { maxHeight: undefined } });
		await expect.poll(() => dataRows(screen.container).length).toBeGreaterThan(8);
		const box = scroller(screen.container);
		expect(box.clientHeight).toBeLessThanOrEqual(512 + 1);
		expect(box.scrollHeight).toBeGreaterThan(box.clientHeight * 10);
	});

	it("renders every row of a grouped table, which is not windowed", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {
			props: { rows: 90, groupBy: (t: { sprint: string }) => t.sprint },
		});
		await expect.poll(() => dataRows(screen.container).length).toBe(90);
		expect(tableOf(screen.container).hasAttribute("aria-rowcount")).toBe(false);
	});
});

function tableOf(c: Element) {
	return c.querySelector("table") as HTMLElement;
}
