import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./DataTableActions.test.svelte";
import type { DataTableRowAction } from "./table-hook.svelte.js";

const dataRows = (c: Element) => Array.from(c.querySelectorAll<HTMLElement>("[data-row]"));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const opacityOf = (el: Element) => Number(getComputedStyle(el).opacity);
const shortcuts = (row: Element) => row.querySelector<HTMLElement>(".ca-datatable__shortcuts");
const menuOf = (_screen: unknown, task: number) =>
	page.getByRole("button", { name: `Actions: Task ${task}` });

const save = vi.fn();
const remove = vi.fn();
const actions = (t: { title: string }): DataTableRowAction[] => [
	{ label: "Edit", primary: true, onSelect: () => save(t.title) },
	{ label: "Share", hidden: t.title === "Task 2", onSelect: () => {} },
	{
		label: "Delete",
		destructive: true,
		confirm: {
			title: `Delete ${t.title}?`,
			description: "This cannot be undone.",
			confirmLabel: "Delete it",
		},
		onSelect: () => remove(t.title),
	},
];

beforeEach(() => {
	save.mockClear();
	remove.mockClear();
	localStorage.clear();
});

describe("Row actions", () => {
	it("confirm asks first; cancel runs nothing, confirm runs once", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { rows: 3, actionsFor: actions } });
		await menuOf(screen, 1).click();
		await page.getByRole("menuitem", { name: "Delete" }).click();
		const dialog = page.getByRole("alertdialog");
		await expect.element(dialog).toBeVisible();
		await vi.waitFor(() => expect(dialog.element().textContent).toContain("Delete Task 1?"));
		expect(remove).not.toHaveBeenCalled();
		expect(await checkA11y(document.body)).toHaveNoViolations();

		await page.getByRole("button", { name: "Cancel" }).click();
		await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
		expect(remove).not.toHaveBeenCalled();

		await menuOf(screen, 3).click();
		await page.getByRole("menuitem", { name: "Delete" }).click();
		await page.getByRole("button", { name: "Delete it" }).click();
		await vi.waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
		expect(remove).toHaveBeenCalledWith("Task 3");
		await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
	});

	it("no confirm: runs at once and never opens the row", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const onRowClick = vi.fn();
		const screen = await render(Harness, {
			props: { rows: 3, actionsFor: actions, onRowClick },
		});
		await menuOf(screen, 2).click();
		await page.getByRole("menuitem", { name: "Edit" }).click();
		expect(save).toHaveBeenCalledWith("Task 2");
		expect(onRowClick).not.toHaveBeenCalled();
		expect(document.querySelector('[role="alertdialog"]')).toBeNull();
	});

	it("a hidden action leaves the menu and the shortcuts", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const hideEdit = (t: { title: string }) =>
			actions(t).map((a) => (a.label === "Edit" ? { ...a, hidden: t.title === "Task 1" } : a));
		const screen = await render(Harness, { props: { rows: 2, actionsFor: hideEdit } });
		const [r1, r2] = dataRows(screen.container);
		expect(r1.querySelector(".ca-datatable__shortcuts")).toBeNull();
		expect(r2.querySelectorAll(".ca-datatable__shortcuts button")).toHaveLength(1);
		await menuOf(screen, 1).click();
		expect(page.getByRole("menuitem", { name: "Edit" }).elements()).toHaveLength(0);
		expect(
			page
				.getByRole("menuitem")
				.elements()
				.map((e) => e.textContent?.trim())
		).toEqual(["Share", "Delete"]);
		await userEvent.keyboard("{Escape}");
		await menuOf(screen, 2).click();
		// Task 2 hides Share instead.
		expect(
			page
				.getByRole("menuitem")
				.elements()
				.map((e) => e.textContent?.trim())
		).toEqual(["Edit", "Delete"]);
	});

	it("a row with every action hidden has no actions button", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, {
			props: {
				rows: 2,
				actionsFor: (t: { title: string }) => (t.title === "Task 1" ? [] : actions(t)),
			},
		});
		expect(screen.container.querySelector('button[aria-label="Actions: Task 1"]')).toBeNull();
		expect(menuOf(screen, 2).elements()).toHaveLength(1);
	});

	it("primary shortcuts show on hover and focus; the menu button stays", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { props: { rows: 3, actionsFor: actions } });
		const [r1, r2] = dataRows(screen.container);
		await frame();
		expect(opacityOf(shortcuts(r1) as Element)).toBe(0);
		expect(opacityOf(menuOf(screen, 1).element())).toBe(1);

		await userEvent.hover(r1);
		await vi.waitFor(() => expect(opacityOf(shortcuts(r1) as Element)).toBe(1));
		expect(opacityOf(shortcuts(r2) as Element)).toBe(0);
		await userEvent.unhover(r1);
		await vi.waitFor(() => expect(opacityOf(shortcuts(r1) as Element)).toBe(0));

		const edit = r2.querySelector<HTMLElement>(".ca-datatable__shortcuts button") as HTMLElement;
		expect(edit.getAttribute("aria-label") ?? edit.textContent?.trim()).toBe("Edit");
		edit.focus();
		await vi.waitFor(() => expect(opacityOf(shortcuts(r2) as Element)).toBe(1));
		edit.click();
		expect(save).toHaveBeenCalledWith("Task 2");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a menu of 22 actions scrolls inside its panel", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const many = () =>
			Array.from({ length: 22 }, (_, i) => ({ label: `Action ${i + 1}`, onSelect: () => {} }));
		const screen = await render(Harness, {
			props: { rows: 1, mobileLayout: "table", actionsFor: many },
		});
		await menuOf(screen, 1).click();
		const menu = document.querySelector<HTMLElement>('[role="menu"]') as HTMLElement;
		await vi.waitFor(() => expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight));
		const box = menu.getBoundingClientRect();
		expect(box.height).toBeLessThanOrEqual(window.innerHeight);
		expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
		expect(["auto", "scroll"]).toContain(getComputedStyle(menu).overflowY);
		await vi.waitFor(() => expect(document.activeElement).toBe(menu));
		await userEvent.keyboard("{End}");
		const last = page.getByRole("menuitem", { name: "Action 22" }).element();
		await vi.waitFor(() => expect(document.activeElement).toBe(last));
		const lastBox = last.getBoundingClientRect();
		const panel = menu.getBoundingClientRect();
		expect(lastBox.bottom).toBeLessThanOrEqual(panel.bottom + 1);
		expect(await checkA11y(document.body)).toHaveNoViolations();
	});
});

const touch = (el: Element, type: string, init: PointerEventInit = {}) => {
	const rect = el.getBoundingClientRect();
	el.dispatchEvent(
		new PointerEvent(type, {
			pointerType: "touch",
			isPrimary: true,
			bubbles: true,
			cancelable: true,
			composed: true,
			clientX: rect.left + 20,
			clientY: rect.top + 20,
			...init,
		})
	);
};
const cardsOf = (c: Element) =>
	Array.from(c.querySelectorAll<HTMLElement>("li.ca-datatable__card"));
const fieldLabels = (root: Element) =>
	Array.from(root.querySelectorAll("dt")).map((e) => e.textContent?.trim());

describe("Phone cards", () => {
	it("a row is a labelled card; no table, no sideways page scroll", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { props: { rows: 3, fields: 3, secret: true } });
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(3));
		expect(screen.container.querySelector("table")).toBeNull();
		const [card] = cardsOf(screen.container);
		expect(card.querySelector(".ca-datatable__card-title")?.textContent).toContain("Task 1");
		expect(card.querySelector(".ca-datatable__card-subtitle")?.textContent).toContain("Owner 1");
		expect(card.textContent).not.toContain("Secret id");
		// The first three metas sit on the card, headed by their column header.
		const onCard = card.querySelector(".ca-datatable__card-meta") as Element;
		expect(fieldLabels(onCard)).toEqual(["Status", "Flagged", "Field 1"]);
		await frame();
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
		expect(card.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("metas past the limit sit in a disclosure, never dropped", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { props: { rows: 2, fields: 3 } });
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(2));
		const [card] = cardsOf(screen.container);
		// Status, Flagged, Field 1, Field 2, Field 3: five metas, the last two behind "2 more".
		const more = card.querySelector("details.ca-datatable__card-more") as HTMLDetailsElement;
		expect(fieldLabels(more)).toEqual(["Field 2", "Field 3"]);
		expect(more.querySelector("summary")?.textContent?.trim()).toBe("2 more");
		expect(more.open).toBe(false);
		await page.getByText("2 more").first().click();
		expect(more.open).toBe(true);
		const fifth = Array.from(more.querySelectorAll("dd")).at(-1) as HTMLElement;
		expect(fifth.textContent).toContain("F3-r1");
		expect(fifth.getBoundingClientRect().height).toBeGreaterThan(0);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a column set to meta is a labelled meta, not a subtitle", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { props: { rows: 1, ownerRole: "meta" } });
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(1));
		const [card] = cardsOf(screen.container);
		expect(card.querySelector(".ca-datatable__card-subtitle")).toBeNull();
		expect(fieldLabels(card)).toEqual(["Owner", "Status", "Flagged"]);
	});

	it("a switch toggles without opening the row; a tap opens it", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onRowClick = vi.fn();
		const onFlag = vi.fn();
		const screen = await render(Harness, { props: { rows: 2, onRowClick, onFlag } });
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(2));
		await page.getByRole("switch", { name: "Flag Task 1" }).click();
		expect(onFlag).toHaveBeenCalledWith("Task 1", true);
		expect(onRowClick).not.toHaveBeenCalled();
		await userEvent.click(
			cardsOf(screen.container)[1].querySelector(".ca-datatable__card-title") as Element
		);
		expect(onRowClick).toHaveBeenCalledTimes(1);
		expect(onRowClick.mock.calls[0][0]).toMatchObject({ id: "t2" });
	});

	it("a select replaces the header row for sorting", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { props: { rows: 3 } });
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(3));
		const titles = () =>
			cardsOf(screen.container).map((c) =>
				c
					.querySelector(".ca-datatable__card-title")
					?.textContent?.replace(/^Title:\s*/, "")
					.trim()
			);
		expect(titles()).toEqual(["Task 1", "Task 2", "Task 3"]);
		await page.getByRole("combobox", { name: "Sort by" }).selectOptions("title:desc");
		await vi.waitFor(() => expect(titles()).toEqual(["Task 3", "Task 2", "Task 1"]));
		await page.getByRole("combobox", { name: "Sort by" }).selectOptions("");
		await vi.waitFor(() => expect(titles()[0]).toBe("Task 1"));
	});

	it("mobileLayout=table keeps the scrolling table", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { props: { rows: 2, mobileLayout: "table" } });
		await frame();
		expect(screen.container.querySelector("table")).not.toBeNull();
		expect(cardsOf(screen.container)).toHaveLength(0);
	});

	it("widening the window turns the cards back into a table", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { props: { rows: 2 } });
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(2));
		await page.viewport(...VIEWPORTS.desktop);
		await vi.waitFor(() => expect(screen.container.querySelector("table")).not.toBeNull());
		expect(cardsOf(screen.container)).toHaveLength(0);
	});

	it("primary actions always show on a card; no density toggle", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, {
			props: { rows: 2, actionsFor: actions, persistKey: "m" },
		});
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(2));
		const shortcut = cardsOf(screen.container)[0].querySelector(
			".ca-datatable__shortcuts"
		) as Element;
		expect(opacityOf(shortcut)).toBe(1);
		expect(
			shortcut.textContent?.trim() || shortcut.querySelector("button")?.getAttribute("aria-label")
		).toBe("Edit");
		expect(screen.container.querySelector("[aria-pressed]")).toBeNull();
		await menuOf(screen, 1).click();
		expect(
			page
				.getByRole("menuitem")
				.elements()
				.map((e) => e.textContent?.trim())
		).toEqual(["Edit", "Share", "Delete"]);
	});

	it("a long press opens the action sheet and not the row", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const onRowClick = vi.fn();
		const screen = await render(Harness, { props: { rows: 2, actionsFor: actions, onRowClick } });
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(2));
		const card = cardsOf(screen.container)[1];
		touch(card.querySelector(".ca-datatable__card-title") as Element, "pointerdown");
		const sheet = page.getByRole("dialog", { name: "Task 2" });
		await expect.element(sheet).toBeVisible();
		touch(card.querySelector(".ca-datatable__card-title") as Element, "pointerup");
		(card.querySelector(".ca-datatable__card-title") as HTMLElement).click();
		expect(onRowClick).not.toHaveBeenCalled();
		// Task 2 hides Share: the sheet lists what the menu lists.
		const items = sheet
			.getByRole("button")
			.elements()
			.map((e) => e.textContent?.trim());
		expect(items.filter((l) => ["Edit", "Share", "Delete"].includes(l ?? ""))).toEqual([
			"Edit",
			"Delete",
		]);
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await sheet.getByRole("button", { name: "Edit" }).click();
		expect(save).toHaveBeenCalledWith("Task 2");
		await expect.element(page.getByRole("dialog", { name: "Task 2" })).not.toBeInTheDocument();
	});

	it("a sheet action with confirm asks in the table dialog", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { props: { rows: 1, actionsFor: actions } });
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(1));
		touch(cardsOf(screen.container)[0], "pointerdown");
		await page
			.getByRole("dialog", { name: "Task 1" })
			.getByRole("button", { name: "Delete" })
			.click();
		await vi.waitFor(() =>
			expect(page.getByRole("alertdialog").element().textContent).toContain("Delete Task 1?")
		);
		expect(remove).not.toHaveBeenCalled();
		await page.getByRole("button", { name: "Delete it" }).click();
		await vi.waitFor(() => expect(remove).toHaveBeenCalledWith("Task 1"));
	});

	it("a short press, a scroll or a control press opens no sheet", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { props: { rows: 1, actionsFor: actions } });
		await vi.waitFor(() => expect(cardsOf(screen.container)).toHaveLength(1));
		const card = cardsOf(screen.container)[0];
		const rect = card.getBoundingClientRect();
		const control = screen.container.querySelector('input[role="switch"]') as Element;
		// Each press runs alone on a fake clock installed before it arms its timer; a press that wrongly
		// armed one would open the sheet once the clock passes the long-press delay.
		const alone = async (press: () => void) => {
			vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
			try {
				press();
				vi.advanceTimersByTime(1000);
			} finally {
				vi.useRealTimers();
			}
			// A sheet that was opened renders after the timer callback: give Svelte and the layer a few frames.
			await frame();
			await frame();
			await frame();
			expect(document.querySelector('[role="dialog"]')).toBeNull();
		};
		await alone(() => {
			touch(card, "pointerdown");
			touch(card, "pointerup");
		});
		await alone(() => {
			touch(card, "pointerdown");
			touch(card, "pointermove", { clientX: rect.left + 20, clientY: rect.top + 80 });
		});
		await alone(() => touch(control, "pointerdown"));
	});
});

describe("Persist", () => {
	const table = (c: Element) => c.querySelector("table") as HTMLElement;
	const headers = (c: Element) =>
		Array.from(c.querySelectorAll("thead th")).map((th) => th.textContent?.trim());
	const densityToggle = () => page.getByRole("button", { name: "Compact rows" });

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("persistKey keeps compact density and hidden columns on reload", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const first = await render(Harness, { props: { rows: 3, persistKey: "tasks" } });
		await densityToggle().click();
		expect(table(first.container).classList.contains("ca-datatable__table--compact")).toBe(true);
		await page.getByRole("button", { name: "Columns" }).click();
		await page.getByRole("menuitemcheckbox", { name: "Status" }).click();
		await userEvent.keyboard("{Escape}");
		expect(headers(first.container)).not.toContain("Status");
		expect(JSON.parse(localStorage.getItem("ca.datatable.tasks") as string)).toEqual({
			density: "compact",
			columns: { status: false },
		});
		first.unmount();

		const second = await render(Harness, { props: { rows: 3, persistKey: "tasks" } });
		await vi.waitFor(() =>
			expect(table(second.container).classList.contains("ca-datatable__table--compact")).toBe(true)
		);
		expect(headers(second.container)).not.toContain("Status");
		expect(headers(second.container)).toContain("Title");
		await expect.element(densityToggle()).toHaveAttribute("aria-pressed", "true");
		expect(await checkA11y(second.container)).toHaveNoViolations();

		const other = await render(Harness, { props: { rows: 3, persistKey: "other" } });
		await frame();
		expect(table(other.container).classList.contains("ca-datatable__table--compact")).toBe(false);
		expect(headers(other.container)).toContain("Status");
	});

	it("turning compact off is remembered too", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		localStorage.setItem("ca.datatable.tasks", JSON.stringify({ density: "compact" }));
		const screen = await render(Harness, { props: { rows: 2, persistKey: "tasks" } });
		await vi.waitFor(() =>
			expect(table(screen.container).classList.contains("ca-datatable__table--compact")).toBe(true)
		);
		await densityToggle().click();
		expect(table(screen.container).classList.contains("ca-datatable__table--compact")).toBe(false);
		expect(JSON.parse(localStorage.getItem("ca.datatable.tasks") as string).density).toBe(
			"default"
		);
	});

	it("without persistKey nothing is written", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const plain = await render(Harness, { props: { rows: 2 } });
		await frame();
		expect(plain.container.querySelector("[aria-pressed]")).toBeNull();
		plain.unmount();
		const bound = await render(Harness, { props: { rows: 2, density: "default" } });
		await densityToggle().click();
		expect(table(bound.container).classList.contains("ca-datatable__table--compact")).toBe(true);
		await page.getByRole("button", { name: "Columns" }).click();
		await page.getByRole("menuitemcheckbox", { name: "Status" }).click();
		expect(headers(bound.container)).not.toContain("Status");
		expect(Object.keys(localStorage).filter((k) => k.startsWith("ca.datatable"))).toEqual([]);
	});

	it("blocked storage: change holds until reload, no throw", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const denied = () => {
			throw new DOMException("denied", "SecurityError");
		};
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(denied);
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(denied);
		const errors: unknown[] = [];
		const onError = (e: ErrorEvent) => errors.push(e.error);
		window.addEventListener("error", onError);
		const screen = await render(Harness, { props: { rows: 2, persistKey: "tasks" } });
		await densityToggle().click();
		expect(table(screen.container).classList.contains("ca-datatable__table--compact")).toBe(true);
		await page.getByRole("button", { name: "Columns" }).click();
		await page.getByRole("menuitemcheckbox", { name: "Status" }).click();
		expect(headers(screen.container)).not.toContain("Status");
		window.removeEventListener("error", onError);
		expect(errors).toEqual([]);
	});

	it("a localStorage getter that throws is survived", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const original = Object.getOwnPropertyDescriptor(window, "localStorage") as PropertyDescriptor;
		Object.defineProperty(window, "localStorage", {
			configurable: true,
			get() {
				throw new DOMException("denied", "SecurityError");
			},
		});
		try {
			const screen = await render(Harness, { props: { rows: 2, persistKey: "tasks" } });
			await densityToggle().click();
			expect(table(screen.container).classList.contains("ca-datatable__table--compact")).toBe(true);
		} finally {
			Object.defineProperty(window, "localStorage", original);
		}
	});

	it("unreadable or misshapen stored values are ignored", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		localStorage.setItem("ca.datatable.tasks", "{not json");
		const broken = await render(Harness, { props: { rows: 2, persistKey: "tasks" } });
		await frame();
		expect(table(broken.container).classList.contains("ca-datatable__table--compact")).toBe(false);
		broken.unmount();
		localStorage.setItem(
			"ca.datatable.tasks",
			JSON.stringify({ density: "huge", columns: { status: "no", owner: false } })
		);
		const odd = await render(Harness, { props: { rows: 2, persistKey: "tasks" } });
		await vi.waitFor(() => expect(headers(odd.container)).not.toContain("Owner"));
		expect(headers(odd.container)).toContain("Status");
		expect(table(odd.container).classList.contains("ca-datatable__table--compact")).toBe(false);
	});
});
