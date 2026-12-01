import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./EditableList.test.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const grip = (name: string) => document.querySelector(`[aria-label="Move ${name}"]`) as HTMLElement;
const live = () =>
	[...document.querySelectorAll("[data-ca-announcer]")].map((e) => e.textContent).join("|");
const visible = (el: Element) => {
	const r = el.getBoundingClientRect();
	return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
};
const SIZES = [
	["desktop", VIEWPORTS.desktop],
	["mobile", VIEWPORTS.mobile],
] as const;

describe("EditableList (#1052)", () => {
	for (const [name, size] of SIZES) {
		it(`add stays inside the window without scrolling, ${name}, even after the last row`, async () => {
			await page.viewport(size[0], size[1]);
			const screen = await render(Harness);
			const add = screen.getByRole("button", { name: "New stage" });
			await expect.element(add).toBeVisible();
			expect(visible(add.element())).toBe(true);
			const region = document.querySelector("[data-ca-editable-list-scroll]") as HTMLElement;
			region.scrollTop = region.scrollHeight;
			await frame();
			expect(visible(add.element())).toBe(true);
			expect(region.scrollHeight).toBeGreaterThan(region.clientHeight);
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		});
	}

	it("keyboard: Space, Down, Down, Space moves row 1 to 3, saves it and keeps the grip focused", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const orders: string[][] = [];
		await render(Harness, { orders, n: 5 });
		grip("Stage 1").focus();
		await userEvent.keyboard(" ");
		await userEvent.keyboard("{ArrowDown}{ArrowDown}");
		await userEvent.keyboard(" ");
		await expect.poll(() => orders.length).toBe(1);
		expect(orders[0].slice(0, 4)).toEqual(["s2", "s3", "s1", "s4"]);
		await expect.poll(() => document.activeElement).toBe(grip("Stage 1"));
	});

	it("Move to position… 40 puts row 1 at index 39 in one action; 101 disables Move", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const orders: string[][] = [];
		const screen = await render(Harness, { orders });
		await screen.getByRole("button", { name: "More actions for Stage 1" }).click();
		await screen.getByRole("menuitem", { name: "Move to position…" }).click();
		const field = screen.getByRole("spinbutton", { name: "Position" });
		await field.fill("101");
		await expect.element(screen.getByRole("button", { name: "Move", exact: true })).toBeDisabled();
		await field.fill("40");
		await screen.getByRole("button", { name: "Move", exact: true }).click();
		await expect.poll(() => orders.length).toBe(1);
		expect(orders[0].indexOf("s1")).toBe(39);
		expect(orders[0]).toHaveLength(100);
		await expect.poll(live).toContain("Stage 1 moved to position 40 of 100.");
	});

	it("name, tag and count never overlap and stay in the row; a long name truncates", async () => {
		for (const [, size] of SIZES) {
			await page.viewport(size[0], size[1]);
			const screen = await render(Harness, { longName: true, n: 6 });
			const rows = [...document.querySelectorAll("[data-dnd-item]")] as HTMLElement[];
			for (const row of [rows[0], rows[3], rows[5]]) {
				const box = row.getBoundingClientRect();
				const parts = ["name", "tag", "meta"]
					.map((p) => row.querySelector(`.ca-editable-list__${p}`))
					.filter((e): e is Element => !!e && getComputedStyle(e).display !== "none")
					.map((e) => e.getBoundingClientRect());
				for (const r of parts) {
					expect(r.left).toBeGreaterThanOrEqual(box.left - 0.5);
					expect(r.right).toBeLessThanOrEqual(box.right + 0.5);
				}
				for (let i = 1; i < parts.length; i++)
					expect(parts[i - 1].right).toBeLessThanOrEqual(parts[i].left + 0.5);
				expect(box.height).toBeGreaterThanOrEqual(touchTarget());
			}
			const long = rows[3].querySelector(".ca-editable-list__name") as HTMLElement;
			expect(long.getAttribute("title")).toContain("A very long");
			if (size[0] < 600) expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);
			await screen.unmount();
		}
	});

	it("no loose up, down or delete button on a row; delete lives in the menu", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { n: 5 });
		expect(
			screen.getByRole("button", { name: /^(Move up|Move down|Delete)/ }).elements()
		).toHaveLength(0);
		await screen.getByRole("button", { name: "More actions for Stage 2" }).click();
		await expect.element(screen.getByRole("menuitem", { name: "Delete" })).toBeVisible();
	});

	it("search shows from 16 items, folds accents, counts N of M and turns dragging off", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const few = await render(Harness, { n: 15 });
		expect(few.getByRole("searchbox").elements()).toHaveLength(0);
		await few.unmount();
		const screen = await render(Harness, { n: 16 });
		const box = screen.getByRole("searchbox");
		await expect.element(box).toBeVisible();
		expect(document.querySelectorAll(".ca-sortable__grip").length).toBe(16);
		await box.fill("stàge 1");
		await expect.element(screen.getByText("8 of 16")).toBeVisible();
		expect(document.querySelectorAll(".ca-sortable__grip").length).toBe(0);
		await screen.getByRole("button", { name: "More actions for Stage 1" }).click();
		await expect.element(screen.getByRole("menuitem", { name: "Move to position…" })).toBeVisible();
		await userEvent.keyboard("{Escape}");
		await box.fill("zzz");
		await expect.element(screen.getByText("Nothing matches your search.")).toBeVisible();
		await screen.getByRole("button", { name: "Clear search", exact: true }).first().click();
		await expect.poll(() => document.querySelectorAll("[data-dnd-item]").length).toBe(16);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("rows carry the real position and size, also while filtered", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { n: 16 });
		await screen.getByRole("searchbox").fill("stage 16");
		await expect.poll(() => document.querySelectorAll("[data-dnd-item]").length).toBe(1);
		const li = document.querySelector("[data-dnd-item]") as HTMLElement;
		expect(li.getAttribute("aria-posinset")).toBe("16");
		expect(li.getAttribute("aria-setsize")).toBe("16");
	});

	it("deleting asks specifically, hands the chosen destination to onremove, and closes", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const removed: string[] = [];
		const screen = await render(Harness, { removed, n: 5 });
		await screen.getByRole("button", { name: "More actions for Stage 2" }).click();
		await screen.getByRole("menuitem", { name: "Delete" }).click();
		await expect
			.element(screen.getByRole("alertdialog", { name: "Delete Stage 2?" }))
			.toBeVisible();
		await screen.getByLabelText("Move deals to", { exact: false }).selectOptions("s3");
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await screen.getByRole("button", { name: "Delete", exact: true }).click();
		await expect.poll(() => removed).toEqual(["s2->s3"]);
		await expect.poll(() => document.querySelectorAll("[role=alertdialog]").length).toBe(0);
	});

	it("a rejected onremove keeps the dialog open and says so", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const removed: string[] = [];
		const screen = await render(Harness, { removed, n: 5, failRemove: true });
		await screen.getByRole("button", { name: "More actions for Stage 2" }).click();
		await screen.getByRole("menuitem", { name: "Delete" }).click();
		await screen.getByRole("button", { name: "Delete", exact: true }).click();
		await expect.poll(() => removed.length).toBe(1);
		await expect.element(screen.getByText(/Could not delete/)).toHaveAttribute("role", "alert");
		await expect.element(screen.getByRole("alertdialog")).toBeVisible();
	});

	it("a reversible delete skips the dialog and offers Undo in a toast", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const removed: string[] = [];
		const undone: string[] = [];
		const screen = await render(Harness, { removed, undone, n: 5, confirmRemove: false });
		await screen.getByRole("button", { name: "More actions for Stage 2" }).click();
		await screen.getByRole("menuitem", { name: "Delete" }).click();
		expect(document.querySelectorAll("[role=alertdialog]").length).toBe(0);
		await expect.poll(() => removed.length).toBe(1);
		await expect.element(screen.getByText("Stage 2 deleted")).toBeVisible();
		await screen.getByRole("button", { name: "Undo" }).click();
		await expect.poll(() => undone).toEqual(["s2"]);
	});

	it("the last required row cannot be deleted and says why; one row has no grip or Move", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { n: 1, required: true });
		expect(document.querySelectorAll(".ca-sortable__grip").length).toBe(0);
		await screen.getByRole("button", { name: "More actions for Stage 1" }).click();
		expect(screen.getByRole("menuitem", { name: /Move/ }).elements()).toHaveLength(0);
		const del = screen.getByRole("menuitem", { name: /Delete/ });
		await expect.element(del).toHaveAttribute("aria-disabled", "true");
		await expect.element(del).toHaveTextContent("Delete Every funnel needs a stage");
	});

	it("Add below adds after that row, opens it in the panel with the name focused", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const adds: (string | undefined)[] = [];
		const screen = await render(Harness, { adds, n: 5 });
		await screen.getByRole("button", { name: "More actions for Stage 2" }).click();
		await screen.getByRole("menuitem", { name: "Add below" }).click();
		expect(adds).toEqual(["s2"]);
		await expect.element(screen.getByRole("dialog", { name: "Edit New stage" })).toBeVisible();
		await expect.element(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
		const names = [...document.querySelectorAll(".ca-editable-list__name")].map((e) =>
			e.textContent?.trim()
		);
		expect(names.slice(0, 4)).toEqual(["Stage 1", "Stage 2", "New stage", "Stage 3"]);
	});

	it("the header add button adds at the end with no anchor", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const adds: (string | undefined)[] = [];
		const screen = await render(Harness, { adds, n: 3 });
		await screen.getByRole("button", { name: "New stage" }).click();
		expect(adds).toEqual([undefined]);
	});

	it("the name opens the panel; closing returns focus to the name; below 900px it is a sheet", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { n: 5 });
		await screen.getByRole("button", { name: "Stage 2", exact: true }).click();
		await expect.element(screen.getByRole("dialog", { name: "Edit Stage 2" })).toBeVisible();
		expect(document.querySelector(".ca-drawer")).not.toBeNull();
		await userEvent.keyboard("{Escape}");
		await expect
			.element(screen.getByRole("button", { name: "Stage 2", exact: true }))
			.toHaveFocus();
		await screen.unmount();
		await page.viewport(...VIEWPORTS.mobile);
		const phone = await render(Harness, { n: 5 });
		await phone.getByRole("button", { name: "Stage 2", exact: true }).click();
		await expect.element(phone.getByRole("dialog", { name: "Edit Stage 2" })).toBeVisible();
		expect(document.querySelector(".ca-sheet")).not.toBeNull();
	});

	it("empty: one sentence and the add button, no dashed box", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { n: 0 });
		await expect.element(screen.getByText("Nothing here yet.")).toBeVisible();
		await expect.element(screen.getByRole("button", { name: "New stage" })).toBeVisible();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("without onreorder the list has no grip and no Move items", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { n: 5, movable: false });
		expect(document.querySelectorAll(".ca-sortable__grip").length).toBe(0);
		await screen.getByRole("button", { name: "More actions for Stage 2" }).click();
		expect(screen.getByRole("menuitem", { name: /Move/ }).elements()).toHaveLength(0);
	});
});
