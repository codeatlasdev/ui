import { describe, expect, it, vi } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./TableDense.test.svelte";

const css = (el: Element, prop: string) => getComputedStyle(el).getPropertyValue(prop);

describe("SimpleTable dense mode (#360)", () => {
	it("compact rows are at most 40px and the frame is dropped", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		const row = document.querySelector("tbody tr[data-row]") as HTMLElement;
		expect(row.getBoundingClientRect().height).toBeLessThanOrEqual(40);
		const table = document.querySelector("table") as HTMLElement;
		expect(css(table, "border-top-width")).toBe("0px");
		expect(css(table, "border-top-left-radius")).toBe("0px");
	});

	it("the defaults keep the frame and the roomy rows", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { density: "default", frame: true, scroll: "x", stickyColumns: 0 });
		const framed = document.querySelector("table") as HTMLElement;
		expect(css(framed, "border-top-width")).not.toBe("0px");
		const roomy = document.querySelector("tbody tr[data-row]") as HTMLElement;
		expect(roomy.getBoundingClientRect().height).toBeGreaterThan(40);
	});

	it("scroll=none leaves overflow to the caller and keeps the header sticky", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		const root = document.querySelector(".ca-table-root") as HTMLElement;
		expect(css(root, "overflow-x")).toBe("visible");
		expect(root.getAttribute("tabindex")).toBeNull();
		expect(root.getAttribute("role")).toBeNull();
	});

	it("sentence-case header with sortable button and aria-sort", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onsort = vi.fn();
		const screen = await render(Harness, { sort: "asc", onsort });
		const th = screen.getByRole("columnheader", { name: "Name" }).element();
		expect(th.getAttribute("aria-sort")).toBe("ascending");
		expect(css(th, "text-transform")).toBe("none");
		await screen.getByRole("button", { name: "Name" }).click();
		expect(onsort).toHaveBeenCalledTimes(1);
		await screen.rerender({ sort: "desc" });
		expect(th.getAttribute("aria-sort")).toBe("descending");
		await screen.rerender({ sort: "none" });
		expect(th.getAttribute("aria-sort")).toBeNull();
	});

	it("group row collapses with aria-expanded and the keyboard", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		const toggle = screen.getByRole("button", { name: /New/ });
		await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
		expect(document.querySelectorAll("tbody tr[data-row]")).toHaveLength(2);
		(toggle.element() as HTMLElement).focus();
		await userEvent.keyboard("{Enter}");
		await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
		expect(document.querySelectorAll("tbody tr[data-row]")).toHaveLength(0);
		await userEvent.keyboard(" ");
		await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
		expect(document.querySelectorAll("tbody tr[data-row]")).toHaveLength(2);
	});

	it("interactive row: Tab, Enter/Space, nested controls do not bubble", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onactivate = vi.fn();
		const screen = await render(Harness, { onactivate });
		const row = document.querySelector("tbody tr[data-row]") as HTMLElement;
		expect(row.tabIndex).toBe(0);
		expect(row.getAttribute("aria-selected")).toBe("false");
		expect(
			(document.querySelectorAll("tbody tr[data-row]")[1] as HTMLElement).getAttribute(
				"aria-selected"
			)
		).toBe("true");
		row.focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard(" ");
		expect(onactivate).toHaveBeenCalledTimes(2);
		onactivate.mockClear();
		await row.click();
		expect(onactivate).toHaveBeenCalledTimes(1);
		onactivate.mockClear();
		// nested controls: checkbox, link, and their keys must not activate the row
		await screen.getByRole("checkbox", { name: "Select Ana Souza" }).click();
		(row.querySelector("a") as HTMLElement).addEventListener("click", (e) => e.preventDefault());
		await page.getByRole("link", { name: "Ana Souza" }).click();
		(row.querySelector("a") as HTMLElement).focus();
		await userEvent.keyboard("{Enter}");
		(row.querySelector('input[type="checkbox"]') as HTMLElement).focus();
		await userEvent.keyboard(" ");
		expect(onactivate).not.toHaveBeenCalled();
		// `data-no-row-click` (the DataTable mark) opts any other element out too
		await (document.querySelector('[data-testid^="skip-"]') as HTMLElement).click();
		expect(onactivate).not.toHaveBeenCalled();
	});

	it("pinned columns paint an opaque background in every row state", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { scroll: "x", wide: true });
		const rows = [...document.querySelectorAll("tbody tr[data-row]")] as HTMLElement[];
		const opaque = (el: Element) => {
			const bg = css(el, "background-color");
			return !/rgba?\(.*,\s*0\)$/.test(bg) && bg !== "transparent" && !/\/ 0\)/.test(bg);
		};
		for (const row of rows) {
			for (const td of [...row.children].slice(0, 2)) {
				expect(css(td, "position")).toBe("sticky");
				expect(opaque(td)).toBe(true);
			}
			expect(css(row.children[2], "position")).not.toBe("sticky");
		}
		// the second pinned column sits right of the first one
		const [a, b] = [...rows[0].children];
		expect(Number.parseFloat(css(b, "left"))).toBeCloseTo(a.getBoundingClientRect().width, 1);
		// hover and selected keep it opaque
		await userEvent.hover(rows[0].children[1] as HTMLElement);
		expect(opaque(rows[0].children[1])).toBe(true);
		expect(opaque(rows[1].children[1])).toBe(true); // selected
		rows[0].focus();
		expect(opaque(rows[0].children[0])).toBe(true);
		// header cells pin too
		const th = document.querySelector("thead th") as HTMLElement;
		expect(css(th, "position")).toBe("sticky");
	});

	it("pinned columns stay opaque in the dark scheme", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		document.documentElement.classList.add("dark");
		try {
			await render(Harness, { scroll: "x", wide: true });
			const td = document.querySelector("tbody tr[data-row] td") as HTMLElement;
			expect(css(td, "background-color")).not.toMatch(/, 0\)|\/ 0\)|transparent/);
		} finally {
			document.documentElement.classList.remove("dark");
		}
	});

	it("works with skeleton and has no a11y violations in each state", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.rerender({ sort: "asc" });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await screen.rerender({ skeleton: true });
		const table = document.querySelector("table") as HTMLElement;
		expect(table.hasAttribute("data-skeleton")).toBe(true);
		expect(table.getBoundingClientRect().height).toBeGreaterThan(0);
	});
});

describe("SimpleTable touch targets (#360)", () => {
	it("sort and group buttons have a 44px hit area under a coarse pointer at 390px", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
		try {
			await render(Harness, { scroll: "x", stickyColumns: 0, frame: true });
			expect(matchMedia("(pointer: coarse)").matches).toBe(true);
			// Same rule as the site's layout audit: the element or its expanded ::after overlay.
			const hit = (e: Element) => {
				const r = e.getBoundingClientRect();
				const a = getComputedStyle(e, "::after");
				const overlay = a.content !== "none" && a.position === "absolute";
				return [
					Math.max(r.width, overlay ? Number.parseFloat(a.width) || 0 : 0),
					Math.max(r.height, overlay ? Number.parseFloat(a.height) || 0 : 0),
				];
			};
			for (const sel of [".ca-table-sort", ".ca-table-group__toggle"]) {
				const el = document.querySelector(sel) as HTMLElement;
				expect(el, sel).not.toBeNull();
				const [w, h] = hit(el);
				expect(Math.min(w, h), `${sel} ${w}x${h}`).toBeGreaterThanOrEqual(touchTarget());
			}
		} finally {
			await cdp().send("Emulation.setTouchEmulationEnabled", { enabled: false });
		}
	});
});

describe("compact table knobs (#683)", () => {
	it("--ca-table-row-h sets the compact row height", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		const table = document.querySelector("table") as HTMLElement;
		const row = document.querySelector("tbody tr[data-row]") as HTMLElement;
		// Taller than the content: the row is exactly the token (the border counts inside it).
		table.style.setProperty("--ca-table-row-h", "48px");
		expect(Math.round(row.getBoundingClientRect().height)).toBe(48);
		// Shorter than padding + line: lower --ca-table-cell-py with it, as the docs say.
		table.style.setProperty("--ca-table-row-h", "32px");
		table.style.setProperty("--ca-table-cell-py", "var(--ca-space-1)");
		expect(Math.round(row.getBoundingClientRect().height)).toBe(32);
	});

	it("TableGroupRow accent draws a rail at the start of the row", async () => {
		await render(Harness);
		expect(css(document.querySelector("tr.ca-table-group > th") as HTMLElement, "box-shadow")).toBe(
			"none"
		);
		await render(Harness, { accent: "rgb(1, 2, 3)" });
		const ths = document.querySelectorAll("tr.ca-table-group > th");
		expect(css(ths[ths.length - 1] as HTMLElement, "box-shadow")).toContain("rgb(1, 2, 3)");
	});

	it("TableSortHeader align=end puts the label at the end of the cell", async () => {
		await render(Harness, { alignValue: true });
		const th = [...document.querySelectorAll("thead th")].at(-1) as HTMLElement;
		const btn = th.querySelector(".ca-table-sort") as HTMLElement;
		expect(css(th, "text-align")).toBe("end");
		expect(
			Math.abs(th.getBoundingClientRect().right - btn.getBoundingClientRect().right)
		).toBeLessThan(16);
	});
});

describe("table tokens and hover (#692)", () => {
	const bodyRow = () => document.querySelector("tbody tr[data-row]") as HTMLElement;
	const tbl = () => document.querySelector("table") as HTMLElement;
	const th = () => document.querySelector("thead th:nth-child(3)") as HTMLElement;
	const td = () => document.querySelector('[data-testid="stage-r1"]') as HTMLElement;
	const hoverCell = () => userEvent.hover(page.getByTestId("stage-r1"));

	it("defaults keep padding and colours", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { density: "default", frame: true, scroll: "x", stickyColumns: 0 });
		expect(css(th(), "padding-left")).toBe("20px");
		expect(css(th(), "padding-top")).toBe("10px");
		expect(css(td(), "padding-left")).toBe("20px");
		// th text is secondary; a td in a `.primary` cell is primary: default td is the secondary one.
		expect(css(td(), "color")).toBe(css(th(), "color"));
	});

	it("tokens: 56px header, 64px rows, 12px padding", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { density: "default", frame: false, scroll: "none", stickyColumns: 0 });
		const t = tbl();
		t.style.setProperty("--ca-table-cell-px", "12px");
		t.style.setProperty("--ca-table-row-h", "64px");
		t.style.setProperty("--ca-table-head-h", "56px");
		t.style.setProperty("--ca-table-head-font-size", "12px");
		t.style.setProperty("--ca-table-head-weight", "400");
		t.style.setProperty("--ca-table-head-bg", "rgb(1, 2, 3)");
		t.style.setProperty("--ca-table-cell-color", "rgb(4, 5, 6)");
		const head = th().parentElement as HTMLElement;
		expect(Math.round(head.getBoundingClientRect().height)).toBe(56);
		expect(Math.round(bodyRow().getBoundingClientRect().height)).toBe(64);
		expect(css(th(), "padding-left")).toBe("12px");
		expect(css(td(), "padding-left")).toBe("12px");
		expect(css(th(), "font-size")).toBe("12px");
		expect(css(th(), "font-weight")).toBe("400");
		expect(css(th(), "background-color")).toBe("rgb(1, 2, 3)");
		expect(css(th().closest("thead") as HTMLElement, "background-color")).toBe("rgb(1, 2, 3)");
		expect(css(td(), "color")).toBe("rgb(4, 5, 6)");
	});

	it("cell-py lowers padding at default density", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { density: "default", frame: false, scroll: "none", stickyColumns: 0 });
		tbl().style.setProperty("--ca-table-cell-py", "4px");
		tbl().style.setProperty("--ca-table-row-h", "40px");
		expect(Math.round(bodyRow().getBoundingClientRect().height)).toBe(40);
	});

	it("row-h below the content minimum is ignored", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { density: "default", frame: false, scroll: "none", stickyColumns: 0 });
		const natural = bodyRow().getBoundingClientRect().height;
		tbl().style.setProperty("--ca-table-row-h", "10px");
		expect(bodyRow().getBoundingClientRect().height).toBe(natural);
	});

	const tinted = (el: HTMLElement) => css(el, "background-color") !== "rgba(0, 0, 0, 0)";

	it("rows tint and point on hover by default", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { interactive: false, density: "default", stickyColumns: 0 });
		const cell = td();
		expect(tinted(cell)).toBe(false);
		await hoverCell();
		await expect.poll(() => cell.closest("tr")?.matches(":hover")).toBe(true);
		await expect.poll(() => tinted(cell)).toBe(true);
		expect(css(cell, "cursor")).toBe("pointer");
	});

	it("hover=false: no tint, no pointer", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, {
			hover: false,
			interactive: false,
			density: "default",
			stickyColumns: 0,
		});
		const cell = td();
		await hoverCell();
		await expect.poll(() => cell.closest("tr")?.matches(":hover")).toBe(true);
		expect(tinted(cell)).toBe(false);
		expect(css(cell, "cursor")).not.toBe("pointer");
	});

	it("hover=false keeps the pointer on interactive rows", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { hover: false, density: "default", stickyColumns: 0 });
		await hoverCell();
		await expect.poll(() => bodyRow().matches(":hover")).toBe(true);
		expect(css(bodyRow(), "cursor")).toBe("pointer");
		expect(tinted(td())).toBe(false);
	});

	it("hover=false has no a11y violations", async () => {
		const screen = await render(Harness, { hover: false, density: "default" });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
