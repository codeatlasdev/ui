import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import type { KanbanMove, KanbanMoveMany } from "./Kanban.svelte";
import Harness from "./KanbanRows.test.svelte";

type Card = { id: string; title: string; row: string };
type Move = KanbanMove<Card> | KanbanMoveMany<Card>;
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const board = () => document.querySelector(".ca-kanban__board") as HTMLElement;
const li = (id: string) => document.querySelector(`[data-card-id="${id}"]`) as HTMLElement;
const body = (id: string) => li(id).querySelector(".ca-kanban__body") as HTMLElement;
const row = (id: string) =>
	document.querySelector(`[data-kanban-row="${id}"]`) as HTMLElement | null;
const colHead = (id: string) =>
	document.querySelector(`.ca-kanban__colhead[data-kanban-column="${id}"]`) as HTMLElement;
const cell = (c: string, r: string) =>
	document.querySelector(
		`.ca-kanban__list[data-kanban-list-col="${c}"][data-kanban-list-row="${r}"]`
	) as HTMLElement;
const center = (el: HTMLElement) => {
	const r = el.getBoundingClientRect();
	return [r.left + r.width / 2, r.top + r.height / 2] as const;
};
const live = () =>
	[...document.querySelectorAll("[data-ca-announcer]")].map((e) => e.textContent).join("|");
const announced = (text: string) => expect.poll(live, { timeout: 30_000 }).toContain(text);
const waitFor = (fn: () => boolean) => expect.poll(fn, { timeout: 30_000 }).toBe(true);
function pointer(type: string, x: number, y: number, target?: EventTarget) {
	(target ?? document).dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			composed: true,
			clientX: x,
			clientY: y,
			pointerId: 3,
			pointerType: "mouse",
			isPrimary: true,
			button: 0,
		})
	);
}
const press = (el: HTMLElement, k: string, init: KeyboardEventInit = {}) => {
	el.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })
	);
	return frame();
};

describe("Kanban rows: layout (#1040)", () => {
	it("3 rows by 4 columns scroll sideways once and their cells align to the column heads", async () => {
		await page.viewport(800, 700);
		await render(Harness, { emptyRows: "show" });
		expect(board().scrollWidth).toBeGreaterThan(board().clientWidth + 100);
		// The only horizontal scroller is the board: the grid and the rows never scroll themselves.
		for (const el of document.querySelectorAll<HTMLElement>(
			".ca-kanban__grid, .ca-kanban__row, .ca-kanban__cells"
		))
			expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth + 1);
		for (const r of ["ana", "bruno", "carla"])
			for (const c of ["new", "talk", "won", "lost"])
				expect(cell(c, r).getBoundingClientRect().left).toBeCloseTo(
					colHead(c).getBoundingClientRect().left,
					0
				);
		expect(document.querySelectorAll("[data-kanban-row]")).toHaveLength(3);
	});

	it("heads stick on both axes: columns to the top, rows under them, labels to the left", async () => {
		await page.viewport(800, 400);
		await render(Harness, { emptyRows: "show", height: 340 });
		const top = board().getBoundingClientRect().top;
		board().scrollTop = 120;
		board().scrollLeft = 160;
		await frame();
		await frame();
		expect(colHead("new").getBoundingClientRect().top).toBeCloseTo(top, 0);
		const heads = document.querySelector(".ca-kanban__colheads") as HTMLElement;
		const rowHead = row("bruno")?.querySelector(".ca-kanban__rowhead") as HTMLElement;
		const rb = rowHead.getBoundingClientRect();
		expect(rb.top).toBeGreaterThanOrEqual(heads.getBoundingClientRect().bottom - 1);
		const label = row("bruno")?.querySelector(".ca-kanban__rowhead-in") as HTMLElement;
		expect(label.getBoundingClientRect().left).toBeLessThan(
			board().getBoundingClientRect().left + 24
		);
		expect(label.getBoundingClientRect().left).toBeGreaterThanOrEqual(
			board().getBoundingClientRect().left
		);
	});

	it("emptyRows hide takes no height, collapse keeps a head, show keeps the cells", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const a = await render(Harness);
		expect(row("carla")).toBeNull();
		const h = document.querySelector(".ca-kanban__grid")?.getBoundingClientRect().height ?? 0;
		a.unmount();
		const b = await render(Harness, { emptyRows: "collapse" });
		expect(row("carla")?.getAttribute("data-folded")).toBe("");
		expect(cell("new", "carla")).not.toBeNull();
		expect(cell("new", "carla").getBoundingClientRect().height).toBe(0);
		b.unmount();
		await render(Harness, { emptyRows: "show" });
		const full = document.querySelector(".ca-kanban__grid")?.getBoundingClientRect().height ?? 0;
		expect(full).toBeGreaterThan(h + 40);
	});

	it("the row head can carry your own label and shows a status dot", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { withHeader: true });
		expect(document.querySelector("[data-testid=rowname-ana]")?.textContent).toBe("ANA");
		expect(row("ana")?.querySelector(".ca-kanban__dot")).not.toBeNull();
	});
});

describe("Kanban rows: collapse (#1040)", () => {
	it("collapsing a row keeps its count, per-column counts and the scroll position", async () => {
		await page.viewport(800, 700);
		const collapses: [string, boolean][] = [];
		const screen = await render(Harness, { collapses });
		board().scrollLeft = 140;
		await frame();
		const before = board().scrollLeft;
		// A DOM click: the test must not let the driver scroll the board to the sticky button.
		(screen.getByRole("button", { name: "Ana, 8 cards" }).element() as HTMLElement).click();
		await waitFor(() => row("ana")?.getAttribute("data-folded") === "");
		expect(collapses).toEqual([["ana", true]]);
		expect(board().scrollLeft).toBe(before);
		const head = row("ana")?.querySelector(".ca-kanban__rowhead") as HTMLElement;
		expect(head.textContent).toContain("8");
		expect(head.querySelector(".ca-kanban__minibar")?.textContent).toContain("New 6");
		expect(li("a0").getBoundingClientRect().height).toBe(0);
		await expect
			.element(screen.getByRole("button", { name: "Ana, 8 cards, collapsed" }))
			.toHaveAttribute("aria-expanded", "false");
		await announced("Ana collapsed");
	});

	it("T on a card collapses its row; a controlled collapsed flag wins", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const collapses: [string, boolean][] = [];
		await render(Harness, { collapses, controlledRow: true });
		await press(body("b0"), "t");
		await waitFor(() => row("bruno")?.getAttribute("data-folded") === "");
		expect(collapses).toEqual([["bruno", true]]);
		const toggle = row("bruno")?.querySelector(".ca-kanban__rowbtn") as HTMLElement;
		toggle.click();
		await waitFor(() => row("bruno")?.getAttribute("data-folded") === null);
		expect(collapses.at(-1)).toEqual(["bruno", false]);
	});
});

describe("Kanban rows: moving (#1040)", () => {
	it("a drag from a row and column to another fills onmove with both", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		await render(Harness, { moves });
		const [x, y] = center(body("a1"));
		const [tx, ty] = center(cell("won", "bruno"));
		pointer("pointerdown", x, y, body("a1"));
		pointer("pointermove", x + 8, y + 8);
		pointer("pointermove", tx, ty);
		await frame();
		expect(cell("won", "bruno").hasAttribute("data-dnd-over")).toBe(true);
		pointer("pointerup", tx, ty);
		await waitFor(() => moves.length === 1);
		expect(moves[0].from).toEqual({ column: "new", index: 1, row: "ana" });
		expect(moves[0].to).toEqual({ column: "won", index: 0, row: "bruno" });
		await announced("Dropped Card a1 in Won · Bruno");
		await waitFor(() => cell("won", "bruno").contains(li("a1")));
	});

	it("moving across rows in the same column reports both rows", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		await render(Harness, { moves });
		const [x, y] = center(body("b0"));
		const [tx, ty] = center(cell("new", "ana"));
		pointer("pointerdown", x, y, body("b0"));
		pointer("pointermove", x + 8, y - 8);
		pointer("pointermove", tx, ty);
		await frame();
		pointer("pointerup", tx, ty);
		await waitFor(() => moves.length === 1);
		expect(moves[0].from.row).toBe("bruno");
		expect(moves[0].to).toEqual({ column: "new", index: 0, row: "ana" });
	});

	it("Escape cancels a drag between rows without a move", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		await render(Harness, { moves });
		const [x, y] = center(body("a1"));
		const [tx, ty] = center(cell("won", "bruno"));
		pointer("pointerdown", x, y, body("a1"));
		pointer("pointermove", x + 8, y + 8);
		pointer("pointermove", tx, ty);
		await frame();
		document.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
		);
		pointer("pointerup", tx, ty);
		await frame();
		expect(moves).toHaveLength(0);
		expect(cell("new", "ana").contains(li("a1"))).toBe(true);
	});

	it("the keyboard lifts a card and the arrows cross columns and rows, Enter drops", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		await render(Harness, { moves });
		body("a2").focus();
		await press(body("a2"), " ");
		await announced("Lifted");
		await press(body("a2"), "ArrowRight");
		await press(body("a2"), "ArrowDown");
		await announced("Talking · Bruno");
		await press(body("a2"), "Enter");
		await waitFor(() => moves.length === 1);
		expect(moves[0].to).toEqual({ column: "talk", index: 0, row: "bruno" });
		expect(moves[0].from.row).toBe("ana");
	});

	it("the Move to menu lists every column-and-row cell and moves there", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		const screen = await render(Harness, { moves });
		await screen.getByRole("button", { name: "Move Card a0 to…" }).click();
		await expect.element(screen.getByRole("menuitem", { name: "Won · Bruno" })).toBeInTheDocument();
		expect(screen.getByRole("menuitem", { name: "New · Ana" }).elements()).toHaveLength(0);
		await screen.getByRole("menuitem", { name: "Won · Bruno" }).click();
		await waitFor(() => moves.length === 1);
		expect(moves[0].to).toEqual({ column: "won", index: 0, row: "bruno" });
		await announced("Card a0 moved to Won · Bruno.");
	});
});

describe("Kanban rows: keyboard and screen reader (#1040)", () => {
	it("arrows keep to the row; Down past the last card goes to the next row", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		body("a5").focus();
		await press(body("a5"), "ArrowDown");
		expect(document.activeElement).toBe(body("b0"));
		await press(body("b0"), "ArrowUp");
		expect(document.activeElement).toBe(body("a5"));
		await press(body("a0"), "ArrowRight");
		expect(document.activeElement).toBe(body("a10"));
		await press(body("a10"), "ArrowRight");
		expect(document.activeElement).toBe(body("a20"));
		// "lost" has no cards: the right arrow stays put.
		await press(body("a20"), "ArrowRight");
		expect(document.activeElement).toBe(body("a20"));
	});

	it("cells, rows and heads are named and the table has no axe violations", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { emptyRows: "show" });
		expect(cell("new", "ana").getAttribute("aria-label")).toBe("New · Ana, 6 cards");
		expect(cell("lost", "carla").getAttribute("aria-label")).toBe("Lost · Carla, 0 cards");
		const grid = document.querySelector(".ca-kanban__grid") as HTMLElement;
		expect(grid.getAttribute("role")).toBe("table");
		expect(row("ana")?.getAttribute("role")).toBe("rowgroup");
		await expect
			.element(screen.getByRole("button", { name: "Bruno, 3 cards" }))
			.toHaveAttribute("aria-expanded", "true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		document.documentElement.classList.add("dark");
		try {
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		} finally {
			document.documentElement.classList.remove("dark");
		}
	});
});

describe("Kanban rows: phone (#1040)", () => {
	it("tabs stay per column and a row is a collapsible group inside the active column", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const collapses: [string, boolean][] = [];
		const screen = await render(Harness, { collapses, height: 640 });
		expect(document.querySelectorAll('[role="tab"]')).toHaveLength(4);
		expect(document.querySelector(".ca-kanban__grid")).toBeNull();
		const groups = document.querySelectorAll("[data-kanban-column='new'] [role=group]");
		expect(groups).toHaveLength(2);
		await expect
			.element(screen.getByRole("button", { name: "Ana, 6 cards" }).first())
			.toBeInTheDocument();
		const head = screen.getByRole("button", { name: "Ana, 6 cards" }).first();
		expect((head.element() as HTMLElement).getBoundingClientRect().height).toBeGreaterThanOrEqual(
			44
		);
		await head.click();
		await waitFor(() => li("a0") === null);
		expect(collapses).toEqual([["ana", true]]);
		await userEvent.click(screen.getByRole("button", { name: "Ana, 6 cards, collapsed" }).first());
		await waitFor(() => li("a0") !== null);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
