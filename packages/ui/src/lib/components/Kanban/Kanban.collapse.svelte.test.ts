import { describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import type { KanbanMove } from "./Kanban.svelte";
import Harness from "./KanbanCollapse.test.svelte";

type Card = { id: string; title: string };
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const section = (id: string) =>
	document.querySelector(`[data-kanban-column="${id}"]`) as HTMLElement;
const card = (id: string) => document.querySelector(`[data-dnd-item="${id}"]`) as HTMLElement;
const board = () => document.querySelector(".ca-kanban__board") as HTMLElement;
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
const key = (el: HTMLElement, k: string) => {
	el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
	return frame();
};
const collapsed = () => [...document.querySelectorAll<HTMLElement>("[data-collapsed]")];

describe("Kanban strips (#1039)", () => {
	it("22 empty of 24 fit 1440px, strips under 800px", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { many: true });
		const strips = collapsed();
		expect(strips).toHaveLength(22);
		expect(board().scrollWidth).toBeLessThanOrEqual(board().clientWidth);
		const sum = strips.reduce((n, s) => n + s.getBoundingClientRect().width, 0);
		expect(sum).toBeLessThanOrEqual(800);
	});

	it("no drop text until a drag starts", async () => {
		await page.viewport(1440, 900);
		const screen = await render(Harness, { many: true });
		expect(board().textContent).not.toMatch(/drop|solte/i);
		expect(section("s5").querySelector(".ca-kanban__empty")).toBeNull();
		expect(screen.container.querySelector(".ca-kanban__list[data-dnd-over]")).toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("every strip opens and names its stage while dragging", async () => {
		await page.viewport(1440, 900);
		await render(Harness, { many: true });
		const [x, y] = center(card("a"));
		pointer("pointerdown", x, y, card("a"));
		pointer("pointermove", x, y + 8);
		await waitFor(() => collapsed().every((s) => s.getBoundingClientRect().width >= 120));
		for (const s of collapsed())
			expect(s.textContent).toContain(
				`Drop in ${s.querySelector("button")?.getAttribute("aria-label")?.split(",")[0]}`
			);
		pointer("pointerup", x, y + 8);
		await waitFor(() => collapsed().every((s) => s.getBoundingClientRect().width <= 40));
	});

	it("a drop on a strip fires onmove, announced", async () => {
		await page.viewport(1440, 900);
		const moves: KanbanMove<Card>[] = [];
		await render(Harness, { many: true, moves });
		const [x, y] = center(card("c"));
		pointer("pointerdown", x, y, card("c"));
		pointer("pointermove", x, y + 8);
		await waitFor(() => section("s2").getBoundingClientRect().width >= 120);
		const [tx, ty] = center(section("s2"));
		pointer("pointermove", tx, ty);
		await frame();
		expect(
			section("s2").querySelector("[data-dnd-over]") ?? section("s2").hasAttribute("data-dnd-over")
		).toBeTruthy();
		pointer("pointerup", tx, ty);
		await waitFor(() => moves.length === 1);
		expect(moves[0].from.column).toBe("s1");
		expect(moves[0].to).toEqual({ column: "s2", index: 0 });
		await announced("Dropped Caio in Stage 2");
	});

	it("a strip is a button, Enter expands it", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const collapses: [string, boolean][] = [];
		const screen = await render(Harness, { collapses });
		const strip = screen.getByRole("button", { name: "Won, 0 cards, collapsed" });
		await expect.element(strip).toHaveAttribute("aria-expanded", "false");
		const el = strip.element() as HTMLElement;
		el.focus();
		expect(document.activeElement).toBe(el);
		await el.click();
		await waitFor(() => !section("won").hasAttribute("data-collapsed"));
		expect(collapses).toEqual([["won", false]]);
		await announced("Won expanded");
		// the expanded empty column is a short breathing line, not a box with text
		const list = section("won").querySelector(".ca-kanban__list") as HTMLElement;
		expect(list.textContent?.trim()).toBe("");
		expect(list.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("backslash expands a strip too", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const collapses: [string, boolean][] = [];
		const screen = await render(Harness, { collapses });
		const el = screen
			.getByRole("button", { name: "Lost, 0 cards, collapsed" })
			.element() as HTMLElement;
		el.focus();
		await key(el, "\\");
		await waitFor(() => collapses.length === 1);
		expect(collapses[0]).toEqual(["lost", false]);
	});

	it("keyboard drag reaches a strip and drops", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		await render(Harness, { moves });
		const handle = card("c1").querySelector("[tabindex]") as HTMLElement;
		handle.focus();
		await key(handle, " ");
		await key(handle, "ArrowRight");
		await key(handle, "ArrowRight");
		await announced("Won");
		await key(handle, "Enter");
		await waitFor(() => moves.length === 1);
		expect(moves[0].to).toEqual({ column: "won", index: 0 });
	});

	it("emptyColumns=show keeps the full empty column", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { emptyColumns: "show", withEmpty: true });
		expect(collapsed()).toHaveLength(0);
		expect(section("won").getBoundingClientRect().width).toBeGreaterThan(200);
		expect(section("won").textContent).toContain("Nothing in Won");
	});

	it("the column menu collapses, the app can own the flag", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const collapses: [string, boolean][] = [];
		const screen = await render(Harness, { controlled: true, collapses, emptyColumns: "show" });
		expect(collapsed()).toHaveLength(0);
		// ··· menu → Collapse on the New column
		await screen.getByRole("button", { name: "New actions" }).click();
		await screen.getByRole("menuitem", { name: "Collapse" }).click();
		await waitFor(() => collapsed().length === 1);
		expect(collapses).toEqual([["new", true]]);
		expect(section("new").hasAttribute("data-collapsed")).toBe(true);
	});

	it("a collapsed column with cards hides them, takes a drop", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		const screen = await render(Harness, { moves, emptyColumns: "show" });
		await screen.getByRole("button", { name: "Talking actions" }).click();
		await screen.getByRole("menuitem", { name: "Collapse" }).click();
		await waitFor(() => section("talk").hasAttribute("data-collapsed"));
		expect(section("talk").querySelector("[data-dnd-item]")).toBeNull();
		await expect
			.element(screen.getByRole("button", { name: "Talking, 1 card, collapsed" }))
			.toBeInTheDocument();
		const [x, y] = center(card("c1"));
		pointer("pointerdown", x, y, card("c1"));
		pointer("pointermove", x, y + 8);
		await waitFor(() => section("talk").getBoundingClientRect().width >= 120);
		const [tx, ty] = center(section("talk"));
		pointer("pointermove", tx, ty);
		await frame();
		pointer("pointerup", tx, ty);
		await waitFor(() => moves.length === 1);
		expect(moves[0].to.column).toBe("talk");
	});

	it("hide lists empty columns in a panel that takes a drop", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: KanbanMove<Card>[] = [];
		const screen = await render(Harness, { emptyColumns: "hide", moves });
		expect(section("won")).toBeNull();
		await expect.element(screen.getByRole("group", { name: "Hidden columns" })).toBeInTheDocument();
		const row = document.querySelector('[data-kanban-hidden="won"]') as HTMLElement;
		expect(row.textContent).toContain("Won");
		const [x, y] = center(card("c1"));
		pointer("pointerdown", x, y, card("c1"));
		pointer("pointermove", x, y + 8);
		const [tx, ty] = center(row);
		pointer("pointermove", tx, ty);
		await frame();
		pointer("pointerup", tx, ty);
		await waitFor(() => moves.length === 1);
		expect(moves[0].to.column).toBe("won");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the empty snippet learns that a drag is on", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { emptyColumns: "show", withEmpty: true });
		const [x, y] = center(card("c1"));
		pointer("pointerdown", x, y, card("c1"));
		pointer("pointermove", x, y + 8);
		await waitFor(() => section("won").textContent?.includes("(drag)") === true);
		pointer("pointerup", x, y + 8);
	});

	it("an open empty column names its drop only while dragging", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { emptyColumns: "show" });
		expect(section("won").textContent).not.toMatch(/drop/i);
		const [x, y] = center(card("c1"));
		pointer("pointerdown", x, y, card("c1"));
		pointer("pointermove", x, y + 8);
		await waitFor(() => section("won").textContent?.includes("Drop in Won") === true);
		pointer("pointerup", x, y + 8);
	});

	it("a limit shows n/limit and marks the column over it", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { emptyColumns: "show", limit: 1 });
		const head = section("new").querySelector(".ca-kanban__head") as HTMLElement;
		expect(head.textContent).toContain("2/1");
		expect(head.querySelector("[data-over-limit]")).not.toBeNull();
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the count button swaps count and summary", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const shownSummary: [string, boolean][] = [];
		const screen = await render(Harness, { emptyColumns: "show", summaries: true, shownSummary });
		const count = section("new").querySelector(".ca-kanban__count--toggle") as HTMLElement;
		expect(count.textContent?.trim()).toBe("2");
		count.click();
		await waitFor(() => count.textContent?.includes("R$ 200") === true);
		expect(count.getAttribute("aria-pressed")).toBe("true");
		expect(shownSummary).toEqual([["new", true]]);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("the + button asks the app to add a card", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const adds: string[] = [];
		const screen = await render(Harness, { emptyColumns: "show", adds });
		await screen.getByRole("button", { name: "Add to Talking" }).click();
		expect(adds).toEqual(["talk"]);
	});

	it("strips do not animate under reduced motion", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		try {
			await render(Harness);
			const d = getComputedStyle(section("won")).transitionDuration;
			expect(parseFloat(d)).toBeLessThanOrEqual(0.08);
		} finally {
			await cdp().send("Emulation.setEmulatedMedia", { features: [] });
		}
	});

	it("with no empty column widths equal emptyColumns=show", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const widths = async (emptyColumns?: "show") => {
			const screen = await render(Harness, { emptyColumns, many: false });
			const out = [...document.querySelectorAll<HTMLElement>("[data-kanban-column]")]
				.filter((s) => s.querySelector("[data-dnd-item]"))
				.map((s) => s.getBoundingClientRect().width);
			screen.unmount();
			return out;
		};
		const auto = await widths();
		const shown = await widths("show");
		expect(auto).toEqual(shown);
		expect(auto.length).toBe(2);
	});

	it("on a phone empty stages go last in the tab strip", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness, { many: true, reversed: true });
		const tabs = [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent?.trim());
		expect(tabs[0]).toContain("Stage 1");
		expect(tabs[1]).toContain("Stage 0");
		expect(tabs[2]).toContain("Stage 23");
		expect(collapsed()).toHaveLength(0);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});
