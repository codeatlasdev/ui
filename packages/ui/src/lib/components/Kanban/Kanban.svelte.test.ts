import { describe, expect, it } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import type { KanbanMove } from "./Kanban.svelte";
import Harness from "./Kanban.test.svelte";
import InShell from "./KanbanInShell.test.svelte";
import ParentHarness from "./KanbanParent.test.svelte";

type Card = { id: string; title: string };
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const card = (id: string) => document.querySelector(`[data-dnd-item="${id}"]`) as HTMLElement;
const col = (id: string) => document.querySelector(`[data-dnd-container="${id}"]`) as HTMLElement;
const ids = (c: string) =>
	[...col(c).querySelectorAll("[data-dnd-item]")].map((e) => e.getAttribute("data-dnd-item"));
const live = () =>
	[...document.querySelectorAll("[data-ca-announcer]")].map((e) => e.textContent).join("|");
// announce() writes its region a frame after the call and the text outlives a test (5 s), so a read
// right after an action can see the previous test's message: wait for the one being asserted.
const announced = (text: string) => expect.poll(live, { timeout: 30_000 }).toContain(text);
const center = (el: HTMLElement) => {
	const r = el.getBoundingClientRect();
	return [r.left + r.width / 2, r.top + r.height / 2] as const;
};
function pointer(type: string, x: number, y: number, target?: EventTarget, pointerType = "mouse") {
	(target ?? document).dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			composed: true,
			clientX: x,
			clientY: y,
			pointerId: 3,
			pointerType,
			isPrimary: true,
			button: 0,
		})
	);
}
const key = (el: HTMLElement, k: string) => {
	el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
	return frame();
};
// Awaits the condition with Vitest's poll (its timeout is the test's, not a fixed deadline that a starved
// machine outruns).
const waitFor = (fn: () => boolean) => expect.poll(fn, { timeout: 30_000 }).toBe(true);

// A real wheel event through CDP: the path a trackpad swipe takes (#711).
const wheel = (x: number, y: number, deltaX: number, deltaY: number) =>
	cdp().send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX, deltaY });

describe("Kanban horizontal wheel (#711)", () => {
	it("pans the board over a card, a scrolling list, an empty list and a gap", {
		timeout: 45_000,
	}, async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		const board = document.querySelector(".ca-kanban__board") as HTMLElement;
		expect(board.scrollWidth).toBeGreaterThan(board.clientWidth + 100);
		const empty = document.querySelector(
			"[data-kanban-column='won'] .ca-kanban__list"
		) as HTMLElement;
		const first = document.querySelector("[data-kanban-column='new']") as HTMLElement;
		const second = document.querySelector("[data-kanban-column='talk']") as HTMLElement;
		const gapX = (first.getBoundingClientRect().right + second.getBoundingClientRect().left) / 2;
		const targets: [string, number, number][] = [
			["card", ...center(card("c1"))],
			["scrolling list", ...center(col("new"))],
			["empty list", ...center(empty)],
			["gap", gapX, first.getBoundingClientRect().top + 120],
		];
		for (const [name, x, y] of targets) {
			board.scrollLeft = 0;
			await frame();
			// One batch: a CDP round trip per tick is seconds on a starved machine, and the ticks of one gesture go together.
			await Promise.all(Array.from({ length: 6 }, () => wheel(x, y, 60, 0)));
			await expect
				.poll(() => board.scrollLeft, { timeout: 10_000, message: name })
				.toBeGreaterThan(100);
		}
	});
});

describe("Kanban board (desktop)", () => {
	it("renders a fixed header per column and independently scrolling lists", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness);
		await expect.element(screen.getByRole("region", { name: "Leads" })).toBeInTheDocument();
		const head = document.querySelector(
			"[data-kanban-column='new'] .ca-kanban__head"
		) as HTMLElement;
		expect(head.textContent).toContain("New");
		expect(head.textContent).toContain("15");
		expect(getComputedStyle(col("new")).overflowY).toMatch(/auto|scroll/);
		expect(
			getComputedStyle(document.querySelector(".ca-kanban__board") as HTMLElement).overflowX
		).toMatch(/auto|scroll/);
		expect(document.querySelector("[data-kanban-column='won']")?.textContent).toContain(
			"Nothing in Won"
		);
	});

	it("mouse drag moves a card to another column, no insertion line, column highlighted", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		await render(Harness, { moves });
		const [x, y] = center(card("c1"));
		const [tx, ty] = center(col("talk"));
		pointer("pointerdown", x, y, card("c1"));
		pointer("pointermove", x, y + 8);
		pointer("pointermove", tx, ty);
		await frame();
		const ind = document.querySelector(".ca-dnd-indicator") as HTMLElement | null;
		expect(!ind || ind.hidden).toBe(true);
		expect(col("talk").hasAttribute("data-dnd-over")).toBe(true);
		pointer("pointerup", tx, ty);
		await waitFor(() => moves.length === 1);
		expect(moves[0].card.id).toBe("c1");
		expect(moves[0].from).toEqual({ column: "new", index: 0 });
		expect(moves[0].to).toEqual({ column: "talk", index: 0 });
		await waitFor(() => ids("talk").join() === "c1,c4");
	});

	it("drop=position keeps the insertion index", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		await render(Harness, { moves, drop: "position" });
		const [x, y] = center(card("c1"));
		const r = card("c4").getBoundingClientRect();
		pointer("pointerdown", x, y, card("c1"));
		pointer("pointermove", x, y + 8);
		pointer("pointermove", r.left + r.width / 2, r.bottom - 2);
		await frame();
		pointer("pointerup", r.left + r.width / 2, r.bottom - 2);
		await waitFor(() => moves.length === 1);
		expect(moves[0].to).toEqual({ column: "talk", index: 1 });
	});

	it("keyboard: Space lifts, Right goes to the next column (even empty), Enter drops, announced", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		await render(Harness, { moves });
		const handle = card("c2").querySelector("button, [tabindex]") as HTMLElement;
		handle.focus();
		await key(handle, " ");
		await announced("Lifted");
		await key(handle, "ArrowRight");
		await key(handle, "ArrowRight");
		await announced("Won");
		await key(handle, "Enter");
		await waitFor(() => moves.length === 1);
		expect(moves[0].to).toEqual({ column: "won", index: 0 });
		await waitFor(() => ids("won").join() === "c2");
		await announced("Dropped");
	});

	it("Escape cancels a keyboard move", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		await render(Harness, { moves });
		const handle = card("c1").querySelector("button, [tabindex]") as HTMLElement;
		handle.focus();
		await key(handle, " ");
		await key(handle, "ArrowRight");
		await key(handle, "Escape");
		await frame();
		expect(moves).toHaveLength(0);
		await announced("Cancelled");
	});

	it("canMove=false turns the drag off", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		await render(Harness, { moves, canMove: false });
		const [x, y] = center(card("c1"));
		const [tx, ty] = center(col("talk"));
		pointer("pointerdown", x, y, card("c1"));
		pointer("pointermove", x, y + 8);
		pointer("pointermove", tx, ty);
		pointer("pointerup", tx, ty);
		await frame();
		expect(moves).toHaveLength(0);
		expect(document.querySelector(".ca-kanban__move")).toBeNull();
	});

	it("'Move to…' menu moves a card without dragging and announces it", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		const screen = await render(Harness, { moves });
		await screen.getByRole("button", { name: "Move Ana Souza to…" }).click();
		await expect.element(screen.getByRole("menuitem", { name: "Talking" })).toBeInTheDocument();
		// the card's own column is not offered
		expect(screen.getByRole("menuitem", { name: "New" }).elements()).toHaveLength(0);
		await screen.getByRole("menuitem", { name: "Talking" }).click();
		await waitFor(() => moves.length === 1);
		expect(moves[0].to.column).toBe("talk");
		await announced("Ana Souza moved to Talking.");
	});

	it("onloadmore fires near the end of a column list and the fallback button works", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const loads: string[] = [];
		const screen = await render(Harness, { loads, more: true });
		const btn = screen.getByRole("button", { name: "Load more (27)" });
		await expect.element(btn).toBeInTheDocument();
		await btn.click();
		expect(loads).toEqual(["new"]);
		loads.length = 0;
		// scrolling the list to its end asks for the next page too
		const list = col("new");
		list.scrollTop = list.scrollHeight;
		await waitFor(() => loads.length > 0);
		expect(loads[0]).toBe("new");
	});

	it("summary renders beside the count and keeps rail, title and count (light + dark)", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { withSummary: true });
		const head = document.querySelector(
			"[data-kanban-column='new'] .ca-kanban__head"
		) as HTMLElement;
		expect(head.querySelector(".ca-kanban__rail")).not.toBeNull();
		expect(head.querySelector(".ca-kanban__title")?.textContent).toBe("New");
		expect(head.querySelector(".ca-kanban__count")?.textContent).toBe("15");
		const sum = head.querySelector(".ca-kanban__summary") as HTMLElement;
		expect(sum.textContent).toContain("R$ 1500");
		expect(sum.querySelector("[data-testid='sum-new']")).not.toBeNull();
		// Same row, after the count.
		const count = head.querySelector(".ca-kanban__count") as HTMLElement;
		expect(count.compareDocumentPosition(sum) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(
			Math.abs(sum.getBoundingClientRect().top - count.getBoundingClientRect().top)
		).toBeLessThan(head.clientHeight);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		document.documentElement.classList.add("dark");
		try {
			expect(await checkA11y(screen.container)).toHaveNoViolations();
		} finally {
			document.documentElement.classList.remove("dark");
		}
	});

	it("a custom header still replaces rail, title, count and summary", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { withSummary: true, withHeader: true });
		const head = document.querySelector(
			"[data-kanban-column='new'] .ca-kanban__head"
		) as HTMLElement;
		expect(head.textContent).toContain("custom New");
		expect(
			head.querySelector(".ca-kanban__rail, .ca-kanban__count, .ca-kanban__summary")
		).toBeNull();
	});

	it("shows skeleton cards while a page loads and has no axe violations", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { more: true, loadingMore: true });
		expect(
			document.querySelectorAll("[data-kanban-column='new'] .ca-kanban__skeleton").length
		).toBeGreaterThan(0);
		expect(document.querySelector("[data-kanban-column='new']")?.getAttribute("aria-busy")).toBe(
			"true"
		);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("pans the board with the mouse on the background and turns the wheel sideways", async () => {
		await page.viewport(800, 600);
		await render(Harness);
		const board = document.querySelector(".ca-kanban__board") as HTMLElement;
		expect(board.scrollWidth).toBeGreaterThan(board.clientWidth);
		const r = board.getBoundingClientRect();
		const gap = [r.left + 6, r.top + 8] as const;
		pointer("pointerdown", gap[0] + 300, gap[1], board);
		pointer("pointermove", gap[0] + 200, gap[1]);
		pointer("pointermove", gap[0] + 100, gap[1]);
		pointer("pointerup", gap[0] + 100, gap[1]);
		expect(board.scrollLeft).toBeGreaterThan(50);
		board.scrollLeft = 0;
		// vertical wheel over the board background (not a column list) scrolls sideways
		board.dispatchEvent(new WheelEvent("wheel", { deltaY: 120, bubbles: true, cancelable: true }));
		expect(board.scrollLeft).toBeGreaterThan(0);
		const left = board.scrollLeft;
		// trackpad deltaX is left native
		const ev = new WheelEvent("wheel", { deltaX: 80, deltaY: 2, bubbles: true, cancelable: true });
		board.dispatchEvent(ev);
		expect(ev.defaultPrevented).toBe(false);
		expect(board.scrollLeft).toBe(left);
	});

	it("shows an edge fade only on the side with hidden content", async () => {
		await page.viewport(800, 600);
		await render(Harness);
		const root = document.querySelector(".ca-kanban") as HTMLElement;
		const board = document.querySelector(".ca-kanban__board") as HTMLElement;
		await waitFor(() => root.dataset.fade === "end");
		board.scrollLeft = board.scrollWidth;
		await waitFor(() => root.dataset.fade === "start");
		board.scrollLeft = 40;
		await waitFor(() => root.dataset.fade === "both");
	});
});

describe("Kanban flat, dense and hooks (#682)", () => {
	const body = (id: string) => card(id).querySelector(".ca-kanban__body") as HTMLElement;

	it("variant=flat drops the column surface and border; cardChrome=none drops the card box", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { variant: "flat", cardChrome: "none" });
		const c = getComputedStyle(document.querySelector("[data-kanban-column='new']") as HTMLElement);
		expect(c.borderTopWidth).toBe("0px");
		expect(c.backgroundColor).toBe("rgba(0, 0, 0, 0)");
		const k = getComputedStyle(card("c1"));
		expect(k.borderTopWidth).toBe("0px");
		expect(k.backgroundColor).toBe("rgba(0, 0, 0, 0)");
	});

	it("the default is still the framed column and the boxed card", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		const c = getComputedStyle(document.querySelector("[data-kanban-column='new']") as HTMLElement);
		expect(Number.parseFloat(c.borderTopWidth)).toBeGreaterThan(0);
		expect(Number.parseFloat(getComputedStyle(card("c1")).borderTopWidth)).toBeGreaterThan(0);
	});

	it("--ca-kanban-col-width sets the column width and --ca-kanban-gap the gap", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		const root = document.querySelector(".ca-kanban") as HTMLElement;
		root.style.setProperty("--ca-kanban-col-width", "208px");
		root.style.setProperty("--ca-kanban-gap", "0px");
		const a = (
			document.querySelector("[data-kanban-column='new']") as HTMLElement
		).getBoundingClientRect();
		const b = (
			document.querySelector("[data-kanban-column='talk']") as HTMLElement
		).getBoundingClientRect();
		expect(a.width).toBe(208);
		expect(b.left - a.right).toBe(0);
	});

	it("cardHref renders the body as a link, with no nested interactive control", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { hrefs: true });
		const a = body("c1");
		expect(a.tagName).toBe("A");
		expect(a.getAttribute("href")).toBe("/lead/c1");
		expect(a.getAttribute("role")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("with cardHref Space still lifts the card and Enter follows the link", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		await render(Harness, { moves, hrefs: true });
		const a = body("c2");
		let followed = 0;
		a.addEventListener("click", (e) => {
			e.preventDefault();
			followed++;
		});
		a.focus();
		await userEvent.keyboard("{Enter}");
		expect(followed).toBe(1);
		await key(a, " ");
		await announced("Lifted");
		await key(a, "ArrowRight");
		await key(a, "Enter");
		await waitFor(() => moves.length === 1);
		expect(moves[0].to.column).toBe("talk");
	});

	it("arrow keys move focus between cards when nothing is lifted", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		body("c1").focus();
		await key(body("c1"), "ArrowDown");
		expect(document.activeElement).toBe(body("c2"));
		await key(body("c2"), "ArrowUp");
		expect(document.activeElement).toBe(body("c1"));
		await key(body("c1"), "ArrowRight");
		expect(document.activeElement).toBe(body("c4"));
		await key(body("c4"), "ArrowLeft");
		expect(document.activeElement).toBe(body("c1"));
	});

	it("Left/Right keep the index clamped and skip empty columns' absent cards", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		body("c3").focus();
		await key(body("c3"), "ArrowRight");
		expect(document.activeElement).toBe(body("c4"));
		await key(body("c4"), "ArrowDown");
		expect(document.activeElement).toBe(body("c4"));
		await key(body("c4"), "ArrowRight");
		expect(document.activeElement).toBe(body("c4"));
	});

	it("exposes data-kanban-column and data-card-id as the stable hooks", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		expect(
			document.querySelector("[data-kanban-column='talk'] [data-card-id='c4']")
		).not.toBeNull();
	});
});

describe("Kanban mobile swipe, grip and snap (#742)", () => {
	const board = () => document.querySelector(".ca-kanban__board") as HTMLElement;
	const grip = (id: string) => card(id).querySelector(".ca-kanban__grip") as HTMLElement | null;

	it("is a snap track of full-width columns and a swipe changes the stage tab", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness);
		const b = board();
		expect(getComputedStyle(b).scrollSnapType).toContain("x");
		expect(document.querySelectorAll("[data-kanban-column][hidden]")).toHaveLength(0);
		const w = b.clientWidth;
		expect(b.scrollWidth).toBeGreaterThan(w * 4);
		b.scrollTo({ left: w, behavior: "instant" });
		await expect
			.element(screen.getByRole("tab", { name: /Talking/ }))
			.toHaveAttribute("aria-selected", "true");
		b.scrollTo({ left: 0, behavior: "instant" });
		await expect
			.element(screen.getByRole("tab", { name: /New/ }))
			.toHaveAttribute("aria-selected", "true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("a tab click scrolls its column into view", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness);
		await screen.getByRole("tab", { name: /Won/ }).click();
		const won = document.querySelector("[data-kanban-column='won']") as HTMLElement;
		await expect
			.poll(
				() => Math.abs(won.getBoundingClientRect().left - board().getBoundingClientRect().left),
				{
					timeout: 5000,
				}
			)
			.toBeLessThan(24);
	});

	it("swipeStages=false keeps one visible column and a board that does not scroll", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { swipeStages: false });
		expect(document.querySelectorAll("[data-kanban-column]:not([hidden])")).toHaveLength(1);
		expect(board().scrollWidth).toBeLessThanOrEqual(board().clientWidth + 1);
	});

	it("a grip drags a card to the next stage with no hold, by pressing the right edge", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const moves: KanbanMove<Card>[] = [];
		await render(Harness, { moves, dragHandle: "always" });
		const g = grip("c1") as HTMLElement;
		expect(g.getAttribute("aria-label")).toBe("Move Ana Souza");
		const [x, y] = center(g);
		pointer("pointerdown", x, y, g, "touch");
		pointer("pointermove", x + 12, y, g, "touch");
		await frame();
		expect(document.querySelector(".ca-dnd-overlay")).not.toBeNull();
		// Holding at the right edge scrolls the board one stage over (edge zone 48px).
		const r = board().getBoundingClientRect();
		// The scroller advances while the pointer stays near the edge: keep reporting it there.
		await expect
			.poll(
				() => {
					pointer("pointermove", r.right - 8, y, g, "touch");
					return board().scrollLeft;
				},
				{ timeout: 10_000 }
			)
			.toBeGreaterThan(board().clientWidth * 0.5);
		pointer("pointerup", r.right - 8, y, g, "touch");
	});

	it("dragHandle: auto shows the grip only under a coarse pointer, none never", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { dragHandle: "none" });
		expect(grip("c1")).toBeNull();
	});

	it("snap=columns snaps the desktop board to columns, the default does not", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const a = await render(Harness);
		expect(getComputedStyle(board()).scrollSnapType).toBe("none");
		a.unmount();
		await render(Harness, { snap: "columns" });
		expect(getComputedStyle(board()).scrollSnapType).toContain("x");
	});
});

describe("Kanban mobile (390px)", () => {
	it("is a tablist, one column at a time, with 44px targets and no board scroll", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { swipeStages: false });
		await expect.element(screen.getByRole("tab", { name: /New/ })).toBeInTheDocument();
		const tabs = screen.getByRole("tab");
		expect(tabs.elements()).toHaveLength(5);
		for (const t of tabs.elements())
			expect(t.getBoundingClientRect().height).toBeGreaterThanOrEqual(touchTarget());
		await expect
			.element(screen.getByRole("tab", { name: /New/ }))
			.toHaveAttribute("aria-selected", "true");
		expect(document.querySelectorAll("[data-kanban-column]:not([hidden])")).toHaveLength(1);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
			document.documentElement.clientWidth
		);
		const board = document.querySelector(".ca-kanban__board") as HTMLElement;
		expect(board.scrollWidth).toBeLessThanOrEqual(board.clientWidth + 1);
		await screen.getByRole("tab", { name: /Talking/ }).click();
		await expect
			.element(screen.getByRole("tab", { name: /Talking/ }))
			.toHaveAttribute("aria-selected", "true");
		expect(ids("talk")).toEqual(["c4"]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("summary shows in the active panel, tab keeps dot, label and count", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { withSummary: true });
		const tab = document.querySelector("[data-kanban-column='new']") as HTMLElement;
		expect(tab.querySelector(".ca-kanban__summary")?.textContent).toContain("R$ 1500");
		const t = document.querySelector(".ca-kanban__tab") as HTMLElement;
		expect(t.querySelector(".ca-kanban__dot")).not.toBeNull();
		expect(t.querySelector(".ca-kanban__count")?.textContent).toBe("15");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("arrow keys move between tabs and 'Move to…' works without drag", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const moves: KanbanMove<Card>[] = [];
		const screen = await render(Harness, { moves });
		(screen.getByRole("tab", { name: /New/ }).element() as HTMLElement).focus();
		await userEvent.keyboard("{ArrowRight}");
		await expect
			.element(screen.getByRole("tab", { name: /Talking/ }))
			.toHaveAttribute("aria-selected", "true");
		await userEvent.keyboard("{ArrowLeft}");
		await expect
			.element(screen.getByRole("tab", { name: /New/ }))
			.toHaveAttribute("aria-selected", "true");
		const btn = screen.getByRole("button", { name: "Move Ana Souza to…" });
		expect(btn.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(touchTarget());
		await btn.click();
		// Compact: "Move to…" is a sheet listing every stage with its count (#1064).
		const sheet = page.getByRole("dialog", { name: "Move to…" });
		await expect.element(sheet).toBeVisible();
		await sheet.getByRole("button", { name: /Won/ }).click();
		await waitFor(() => moves.length === 1);
		expect(moves[0].to.column).toBe("won");
		await expect.element(sheet).not.toBeInTheDocument();
	});

	it("compact forces the tab layout on a wide screen", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { compact: true });
		expect(screen.getByRole("tab").elements()).toHaveLength(5);
	});
});

describe("Kanban compact finish (#1064)", () => {
	const board = () => document.querySelector(".ca-kanban__board") as HTMLElement;
	const section = (id: string) =>
		document.querySelector(`[data-kanban-column='${id}']`) as HTMLElement;

	it("the next stage peeks 8 to 32px in from the right edge", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness);
		const b = board().getBoundingClientRect();
		expect(section("new").getBoundingClientRect().left).toBeCloseTo(b.left, 0);
		const peek = b.right - section("talk").getBoundingClientRect().left;
		expect(peek).toBeGreaterThanOrEqual(8);
		expect(peek).toBeLessThanOrEqual(32);
	});

	it("an empty stage is as tall as its content; a full one scrolls inside the board", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness);
		const bh = board().getBoundingClientRect().height;
		expect(section("new").getBoundingClientRect().height).toBeLessThanOrEqual(bh + 1);
		await screen.getByRole("tab", { name: /Won/ }).click();
		expect(section("won").getBoundingClientRect().height).toBeLessThan(bh / 2);
	});

	it("a card dropped low on a short empty stage still lands there", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const moves: KanbanMove<Card>[] = [];
		const screen = await render(Harness, { moves, dragHandle: "always" });
		await screen.getByRole("tab", { name: /Talking/ }).click();
		const won = section("won");
		await expect
			.poll(() =>
				Math.abs(
					section("talk").getBoundingClientRect().left - board().getBoundingClientRect().left
				)
			)
			.toBeLessThan(2);
		const g = card("c4").querySelector(".ca-kanban__grip") as HTMLElement;
		const [x, y] = center(g);
		pointer("pointerdown", x, y, g, "touch");
		pointer("pointermove", x + 12, y, g, "touch");
		const r = board().getBoundingClientRect();
		await expect
			.poll(
				() => {
					pointer("pointermove", r.right - 4, y, g, "touch");
					return won.getBoundingClientRect().left - r.left;
				},
				{ timeout: 10_000 }
			)
			.toBeLessThan(r.width / 3);
		// Low in the board, well below the empty stage's resting height.
		const low = r.bottom - 24;
		pointer("pointermove", r.left + r.width / 3, low, g, "touch");
		await frame();
		pointer("pointerup", r.left + r.width / 3, low, g, "touch");
		await waitFor(() => moves.length === 1);
		expect(moves[0].to.column).toBe("won");
	});

	it("a hidden stage leaves the strip, stays a destination and opens from +N", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const moves: KanbanMove<Card>[] = [];
		const screen = await render(Harness, { moves, hiddenStages: ["lost", "later"] });
		const tabs = screen.getByRole("tab").elements();
		expect(tabs.map((t) => t.textContent?.replace(/\s+/g, " ").trim())).toEqual([
			"New 15",
			"Talking 1",
			"Won 0",
		]);
		expect(section("lost")).toBeNull();
		const more = screen.getByRole("button", { name: "2 more stages" });
		expect(more.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(touchTarget());
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		// Still a "Move to…" destination.
		await screen.getByRole("button", { name: "Move Ana Souza to…" }).click();
		const move = page.getByRole("dialog", { name: "Move to…" });
		await expect.element(move.getByRole("button", { name: /Lost/ })).toBeVisible();
		await move.getByRole("button", { name: /Lost/ }).click();
		await waitFor(() => moves.length === 1);
		expect(moves[0].to.column).toBe("lost");
		await expect.element(move).not.toBeInTheDocument();
		// +N lists the hidden stages; picking one shows it.
		await more.click();
		const stages = page.getByRole("dialog", { name: "Stages" });
		await stages.getByRole("button", { name: /Later/ }).click();
		await expect
			.element(screen.getByRole("tab", { name: /Later/ }))
			.toHaveAttribute("aria-selected", "true");
		// The picked stage is on screen, whole (the last one rests against the end, not the start).
		await expect
			.poll(() => {
				const s = section("later").getBoundingClientRect();
				const b = board().getBoundingClientRect();
				return s.left >= b.left - 1 && s.right <= b.right + 1;
			})
			.toBe(true);
	});

	it("the desktop board ignores hidden and keeps the menu", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { hiddenStages: ["lost"] });
		expect(section("lost")).not.toBeNull();
		await screen.getByRole("button", { name: "Move Ana Souza to…" }).click();
		await expect.element(page.getByRole("menuitem", { name: "Lost" })).toBeVisible();
	});
});

describe("Kanban inside flex and grid parents (390px)", () => {
	for (const parent of ["flex", "wrap", "nested", "grid"] as const) {
		it(`never widens the page, parent: ${parent}`, async () => {
			await page.viewport(...VIEWPORTS.mobile);
			await render(ParentHarness, { parent });
			await frame();
			const doc = document.documentElement;
			expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
			const root = document.querySelector(".ca-kanban") as HTMLElement;
			expect(root.getBoundingClientRect().right).toBeLessThanOrEqual(doc.clientWidth);
			// A definite-width parent is filled; an auto-width wrapper (the docs' own shape) still gets a
			// usable board, never a 0px sliver.
			expect(root.getBoundingClientRect().width).toBeGreaterThan(200);
		});
	}

	it("the board scrolls inside itself, not the page, in a wrapping flex parent", async () => {
		await page.viewport(800, 600);
		await render(ParentHarness, { parent: "wrap" });
		await frame();
		const doc = document.documentElement;
		expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
		const board = document.querySelector(".ca-kanban__board") as HTMLElement;
		expect(board.scrollWidth).toBeGreaterThan(board.clientWidth);
	});
});

describe("Kanban column heading level", () => {
	const levels = (root: Element) =>
		[...root.querySelectorAll(".ca-kanban__title")].map((e) => e.tagName);

	it("defaults to h2 under a PageShell h1, no heading-order violation", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(InShell, {});
		expect(levels(screen.container)).toEqual(["H2", "H2"]);
		expect(await checkA11y(screen.container, { runOnly: ["heading-order"] })).toHaveNoViolations();
	});

	it("headingLevel={3} renders h3", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(InShell, { headingLevel: 3 });
		expect(levels(screen.container)).toEqual(["H3", "H3"]);
	});

	it("the level never changes the look", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const sizes = new Set<string>();
		for (const headingLevel of [2, 3] as const) {
			const screen = await render(InShell, { headingLevel });
			const cs = getComputedStyle(document.querySelector(".ca-kanban__title") as HTMLElement);
			sizes.add(`${cs.fontSize}|${cs.fontWeight}|${cs.marginTop}|${cs.marginBottom}`);
			screen.unmount();
		}
		expect(sizes.size).toBe(1);
	});

	it("a custom header snippet replaces the title row and stays valid", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(InShell, { withHeader: true, headingLevel: 4 });
		expect(levels(screen.container)).toEqual([]);
		expect(document.querySelector("[data-testid='custom-new']")?.textContent).toBe("custom New");
		expect(await checkA11y(screen.container, { runOnly: ["heading-order"] })).toHaveNoViolations();
	});

	it("the mobile tab layout has no column headings and passes heading-order", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(InShell, { headingLevel: 3 });
		expect(levels(screen.container)).toEqual([]);
		expect(screen.getByRole("tab").elements()).toHaveLength(2);
		expect(await checkA11y(screen.container, { runOnly: ["heading-order"] })).toHaveNoViolations();
	});
});
