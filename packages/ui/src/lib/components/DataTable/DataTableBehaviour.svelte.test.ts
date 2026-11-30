import { describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./DataTableBehaviour.test.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const scroller = (c: Element) =>
	c.querySelector<HTMLElement>(".ca-datatable__scroll") as HTMLElement;
const tableOf = (c: Element) => c.querySelector("table") as HTMLElement;
const dataRows = (c: Element) => Array.from(c.querySelectorAll<HTMLElement>("tbody tr[data-row]"));
const press = (el: Element, k: string) => {
	const e = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
	el.dispatchEvent(e);
	return e;
};

describe("DataTable sticky header and pinned columns", () => {
	it("keeps the header in view while 60 rows scroll inside the region", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { maxHeight: "24rem" } });
		const box = scroller(screen.container);
		box.scrollTop = 600;
		await frame();
		expect(box.scrollTop).toBeGreaterThan(300);
		const th = screen.container.querySelector("thead th") as HTMLElement;
		expect(Math.abs(th.getBoundingClientRect().top - box.getBoundingClientRect().top)).toBeLessThan(
			2
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("stickyHeader={false} lets the header scroll away", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { maxHeight: "24rem", stickyHeader: false } });
		const box = scroller(screen.container);
		box.scrollTop = 600;
		await frame();
		const th = screen.container.querySelector("thead th") as HTMLElement;
		expect(th.getBoundingClientRect().bottom).toBeLessThan(box.getBoundingClientRect().top);
	});

	it("adds no inner scroll when the parent sets no height limit", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {});
		const box = scroller(screen.container);
		expect(box.scrollHeight).toBeLessThanOrEqual(box.clientHeight + 1);
		expect(getComputedStyle(box).maxHeight).toBe("none");
	});

	it("pins the first column, opaque, while the table scrolls sideways", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {
			props: { wide: true, pinFirstColumn: true, maxHeight: "24rem" },
		});
		const box = scroller(screen.container);
		expect(box.scrollWidth).toBeGreaterThan(box.clientWidth + 200);
		box.scrollLeft = 400;
		await frame();
		const left = box.getBoundingClientRect().left;
		for (const sel of ["thead th:first-child", "tbody tr:nth-child(5) td:first-child"]) {
			const cell = screen.container.querySelector(sel) as HTMLElement;
			expect(Math.abs(cell.getBoundingClientRect().left - left)).toBeLessThan(2);
		}
		const body = screen.container.querySelector("tbody td:first-child") as HTMLElement;
		const bg = getComputedStyle(body).backgroundColor;
		expect(bg).not.toBe("rgba(0, 0, 0, 0)");
		expect(bg).not.toContain("/");
	});

	it("with a drag grip the grip pins first and the first column pins after it", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {
			props: { wide: true, pinFirstColumn: true, onReorder: () => {}, maxHeight: "24rem" },
		});
		const box = scroller(screen.container);
		box.scrollLeft = 400;
		await frame();
		const grip = screen.container.querySelector("tbody td:first-child") as HTMLElement;
		const first = screen.container.querySelector("tbody td:nth-child(2)") as HTMLElement;
		const left = box.getBoundingClientRect().left;
		expect(Math.abs(grip.getBoundingClientRect().left - left)).toBeLessThan(2);
		expect(
			Math.abs(first.getBoundingClientRect().left - grip.getBoundingClientRect().right)
		).toBeLessThan(2);
	});

	it("without pinFirstColumn the first column scrolls away", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { wide: true, maxHeight: "24rem" } });
		const box = scroller(screen.container);
		box.scrollLeft = 400;
		await frame();
		const cell = screen.container.querySelector("tbody td:first-child") as HTMLElement;
		expect(cell.getBoundingClientRect().right).toBeLessThan(box.getBoundingClientRect().left);
	});

	it("rowActions pins an actions column to the right edge", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {
			props: { wide: true, actions: true, maxHeight: "24rem" },
		});
		const box = scroller(screen.container);
		box.scrollLeft = 0;
		await frame();
		const right = box.getBoundingClientRect().left + box.clientWidth;
		const cell = screen.container.querySelector(
			"tbody tr:nth-child(3) td:last-child"
		) as HTMLElement;
		expect(Math.abs(cell.getBoundingClientRect().right - right)).toBeLessThan(2);
		expect(screen.container.querySelector("thead th:last-child")?.textContent).toContain("Actions");
		await expect.element(screen.getByRole("button", { name: "Edit Task 3" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a click in the actions cell never reaches onRowClick", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onRowClick = vi.fn();
		const screen = await render(Harness, { props: { rows: 4, actions: true, onRowClick } });
		await screen.getByRole("button", { name: "Edit Task 2" }).click();
		const cell = screen.container.querySelector(
			"tbody tr:nth-child(2) td:last-child"
		) as HTMLElement;
		cell.click();
		expect(onRowClick).not.toHaveBeenCalled();
	});
});

describe("DataTable keyboard, scroll region and intent", () => {
	it("Enter and Space on a focused row call onRowClick once; Space is kept", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onRowClick = vi.fn();
		const screen = await render(Harness, { props: { rows: 4, onRowClick } });
		const rows = dataRows(screen.container);
		expect(rows.every((r) => r.tabIndex === 0)).toBe(true);
		rows[1].focus();
		expect(document.activeElement).toBe(rows[1]);
		expect(press(rows[1], "Enter").defaultPrevented).toBe(true);
		expect(onRowClick).toHaveBeenCalledTimes(1);
		expect(onRowClick.mock.calls[0][0]).toMatchObject({ id: "t2" });
		expect(press(rows[1], " ").defaultPrevented).toBe(true);
		expect(onRowClick).toHaveBeenCalledTimes(2);
		expect(press(rows[1], "a").defaultPrevented).toBe(false);
		expect(onRowClick).toHaveBeenCalledTimes(2);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a key pressed on a control inside the row is not a row activation", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onRowClick = vi.fn();
		const screen = await render(Harness, { props: { rows: 3, actions: true, onRowClick } });
		const edit = screen.getByRole("button", { name: "Edit Task 1" }).element();
		press(edit, "Enter");
		press(edit, " ");
		expect(onRowClick).not.toHaveBeenCalled();
	});

	it("rows are not focusable without onRowClick; rowLabel names them", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const plain = await render(Harness, { props: { rows: 3 } });
		expect(dataRows(plain.container).some((r) => r.hasAttribute("tabindex"))).toBe(false);
		const named = await render(Harness, {
			props: {
				rows: 3,
				onRowClick: () => {},
				rowLabel: (t: { title: string }) => `Open ${t.title}`,
			},
		});
		expect(dataRows(named.container)[0].getAttribute("aria-label")).toBe("Open Task 1");
	});

	it("the scroll region is a named, focusable region while it overflows", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { wide: true, rows: 5 } });
		const box = scroller(screen.container);
		expect(box.getAttribute("role")).toBe("region");
		expect(box.getAttribute("aria-label")).toBe("Scrollable table");
		await vi.waitFor(() => expect(box.getAttribute("tabindex")).toBe("0"));
		box.focus();
		expect(document.activeElement).toBe(box);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		const fits = await render(Harness, { props: { rows: 3 } });
		await vi.waitFor(() => expect(scroller(fits.container).hasAttribute("tabindex")).toBe(false));
	});

	it("onRowIntent fires once per pointer entry into a row", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onRowIntent = vi.fn();
		const screen = await render(Harness, { props: { rows: 4, onRowIntent } });
		const [r1, r2] = dataRows(screen.container);
		await userEvent.hover(r1.querySelector("td:last-child") as HTMLElement);
		await userEvent.hover(r1.querySelector("td:first-child") as HTMLElement);
		expect(onRowIntent).toHaveBeenCalledTimes(1);
		expect(onRowIntent.mock.calls[0][0]).toMatchObject({ id: "t1" });
		await userEvent.hover(r2);
		expect(onRowIntent).toHaveBeenCalledTimes(2);
		await userEvent.hover(r1);
		expect(onRowIntent).toHaveBeenCalledTimes(3);
	});
});

describe("DataTable intent on press", () => {
	it("a press right after the entry is the same intent", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onRowIntent = vi.fn();
		const screen = await render(Harness, { props: { rows: 3, onRowIntent } });
		await userEvent.click(dataRows(screen.container)[0].querySelector("td") as HTMLElement);
		expect(onRowIntent).toHaveBeenCalledTimes(1);
	});
});

describe("DataTable loading", () => {
	it("the skeleton is exactly as tall as the loaded table", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const loaded = await render(Harness, { props: { rows: 10, pageSize: 10 } });
		const skeleton = await render(Harness, { props: { rows: 0, pageSize: 10, isLoading: true } });
		await frame();
		expect(skeleton.container.querySelectorAll("tbody tr")).toHaveLength(10);
		expect(tableOf(skeleton.container).getBoundingClientRect().height).toBe(
			tableOf(loaded.container).getBoundingClientRect().height
		);
		expect(skeleton.container.textContent).not.toContain("No records");
		expect(await checkA11y(skeleton.container)).toHaveNoViolations();
	});

	it("aria-busy is set while loading and removed when the data arrives", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { rows: 3, isLoading: true } });
		expect(scroller(screen.container).getAttribute("aria-busy")).toBe("true");
		await screen.rerender({ rows: 3, isLoading: false });
		expect(scroller(screen.container).hasAttribute("aria-busy")).toBe(false);
	});

	it("stale rows stay visible under the busy indicator", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { rows: 5, isLoading: true } });
		expect(dataRows(screen.container)).toHaveLength(5);
		expect(screen.container.querySelector(".ca-datatable__skeleton")).toBeNull();
		expect(screen.container.querySelector(".ca-datatable__busy")).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("DataTable empty state and Clear filters", () => {
	it("Clear filters clears the search and the facet and restores the table", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { rows: 6, clearable: true } });
		const search = screen.getByRole("searchbox", { name: "Search tasks" });
		await search.fill("Task 1");
		await screen.getByRole("button", { name: "Only done" }).click();
		await expect.element(screen.getByText("No results")).toBeInTheDocument();
		await screen.getByRole("button", { name: "Clear filters" }).click();
		await expect.element(search).toHaveValue("");
		await expect.element(screen.getByText("facet off")).toBeInTheDocument();
		expect(dataRows(screen.container)).toHaveLength(6);
	});

	it("Clear filters shows for a facet alone when onClearFilters is set", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { rows: 1, clearable: true } });
		await screen.getByRole("button", { name: "Only done" }).click();
		await screen.getByRole("button", { name: "Clear filters" }).click();
		expect(dataRows(screen.container)).toHaveLength(1);
	});

	it("no Clear filters button when nothing is filtered", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { rows: 0, clearable: true } });
		await expect.element(screen.getByText("No records")).toBeInTheDocument();
		expect(screen.container.querySelector(".ca-datatable__clear")).toBeNull();
	});

	it("without onClearFilters the button clears only the search", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { rows: 6 } });
		const search = screen.getByRole("searchbox", { name: "Search tasks" });
		await screen.getByRole("button", { name: "Only done" }).click();
		await search.fill("zzz");
		await screen.getByRole("button", { name: "Clear search" }).click();
		await expect.element(search).toHaveValue("");
		await expect.element(screen.getByText("facet on")).toBeInTheDocument();
		expect(dataRows(screen.container)).toHaveLength(3);
	});

	it("no records and no filter says so, without blaming a filter", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { rows: 0 } });
		await expect.element(screen.getByText("No records")).toBeInTheDocument();
		expect(screen.container.textContent).not.toMatch(/match|filter/i);
		expect(screen.container.querySelector(".ca-datatable__clear")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
