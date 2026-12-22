import { describe, expect, it, mock } from "bun:test";
import { createRawSnippet, tick } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Kanban from "./Kanban.svelte";

// DOM layer. The vertical name is painted from `data-label` by kanban.css; its look is checked by hand in a browser.
// `render` types the props of the generic component with `T = unknown`, so the callbacks narrow the card.
type Lead = { id: string; name: string; row: string };
const lead = (l: unknown) => l as Lead;
const card = createRawSnippet((l: () => unknown) => ({
	render: () => `<span>${lead(l()).name}</span>`,
}));
const columns = [
	{
		id: "new",
		label: "New",
		items: [
			{ id: "a", name: "Acme", row: "ent" },
			{ id: "b", name: "Bakery", row: "smb" },
		],
	},
	{ id: "qualified", label: "Qualified opportunity", items: [] },
];
const rows = [
	{ id: "ent", label: "Enterprise" },
	{ id: "smb", label: "Small business" },
];

const stageHead = createRawSnippet((c: () => unknown) => ({
	render: () => `<h2 class="stage-head">${(c() as { label: string }).label}</h2>`,
}));
const summary = createRawSnippet(() => ({ render: () => `<span class="sum">R$ 10</span>` }));
const compactBoard = (props: Record<string, unknown> = {}) =>
	render(Kanban, {
		columns,
		getId: (l: unknown) => lead(l).id,
		label: "Leads",
		card,
		compact: true,
		emptyColumns: "show",
		...props,
	});

describe("Kanban compact layout (#1820)", () => {
	it("compactHeader names each stage above its own cards, in place of summary", async () => {
		const { container } = compactBoard({ compactHeader: stageHead, summary });
		const panels = [...container.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
		const heads = panels.map((p) => p.querySelector(".stage-head")?.textContent);
		expect(heads).toEqual(["New", "Qualified opportunity"]);
		expect(container.querySelector(".sum")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("renders compactHeader only in the compact layout", () => {
		const { container } = compactBoard({ compactHeader: stageHead, compact: false });
		expect(container.querySelector(".stage-head")).toBeNull();
	});

	it("Move to lists every stage, the card's own disabled, and moves the card", async () => {
		const moves: string[] = [];
		const onmove = (m: { to: { column: string } }) => moves.push(m.to.column);
		const { container } = compactBoard({ onmove });
		await click(byRole(container, "button", { name: "Move Acme to…" }));
		const here = byRole(document.body, "button", { name: /New/ });
		expect(here.hasAttribute("disabled")).toBe(true);
		expect(here.getAttribute("aria-current")).toBe("true");
		await click(byRole(document.body, "button", { name: /Qualified opportunity/ }));
		expect(moves).toEqual(["qualified"]);
	});
});

describe("Kanban rows, folded stage (#1820)", () => {
	it("names the stage in every folded cell, not only in the header strip", async () => {
		const screen = render(Kanban, {
			columns,
			rows,
			getId: (l: unknown) => lead(l).id,
			getRow: (l: unknown) => lead(l).row,
			emptyColumns: "collapse",
			compact: false,
			label: "Leads",
			card,
		});
		const cells = [...screen.container.querySelectorAll<HTMLElement>(".ca-kanban__cell")];
		const folded = cells.filter((c) => c.hasAttribute("data-collapsed"));
		expect(folded.map((c) => c.dataset.label)).toEqual([
			"Qualified opportunity",
			"Qualified opportunity",
		]);
		expect(
			cells.filter((c) => !c.hasAttribute("data-collapsed")).every((c) => !c.dataset.label)
		).toBe(true);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});
});

describe("Kanban onopen (#2331)", () => {
	const open = (props: Record<string, unknown> = {}) => {
		const onopen = mock();
		const screen = compactBoard({ onopen, compact: false, ...props });
		const body = () => screen.container.querySelector<HTMLElement>(".ca-kanban__body")!;
		return { ...screen, onopen, body };
	};
	const opened = (onopen: ReturnType<typeof mock>) => onopen.mock.calls.map((c) => lead(c[0]).id);
	const pointer = (target: EventTarget, type: string, x: number) =>
		target.dispatchEvent(
			new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, clientX: x })
		);

	it("a click and Enter open the card; Space lifts it", async () => {
		const { container, onopen, body } = open();
		await click(body());
		await press(body(), "Enter");
		expect(opened(onopen)).toEqual(["a", "a"]);
		expect(container.querySelector("[data-dnd-dragging]")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
		await press(body(), " ");
		expect(container.querySelector("[data-dnd-dragging]")).not.toBeNull();
		await press(body(), "Escape");
		expect(onopen).toHaveBeenCalledTimes(2);
	});

	it("a drag released on the same card does not open it", async () => {
		const { onopen, body } = open();
		pointer(body(), "pointerdown", 0);
		pointer(document, "pointermove", 40);
		// The hand is still down: the click comes long after the drag began.
		await new Promise((done) => setTimeout(done));
		pointer(document, "pointerup", 40);
		await click(body());
		expect(onopen).not.toHaveBeenCalled();
		await new Promise((done) => setTimeout(done));
		await click(body());
		expect(opened(onopen)).toEqual(["a"]);
	});

	it("a board that cannot move still opens with Enter and Space", async () => {
		const { onopen, body } = open({ canMove: false });
		expect(body().getAttribute("role")).toBe("button");
		await press(body(), "Enter");
		await press(body(), " ");
		expect(opened(onopen)).toEqual(["a", "a"]);
	});
});

describe("Kanban canDrop (#2385)", () => {
	const WHY = "Approve it first";
	const guarded = (props: Record<string, unknown> = {}) => {
		const onmove = mock();
		const canDrop = (_: unknown, c: { id: string }) => c.id !== "qualified" || WHY;
		const screen = compactBoard({ onmove, canDrop, compact: false, ...props });
		const list = (id: string) =>
			screen.container.querySelector<HTMLElement>(`[data-kanban-list-col="${id}"]`)!;
		return { ...screen, onmove, list };
	};
	const said = () => until(() => document.querySelector("[aria-live='assertive']")?.textContent);

	it("a keyboard drop on a refusing column moves nothing and says why", async () => {
		const { container, onmove, list } = guarded();
		await press(container.querySelector<HTMLElement>(".ca-kanban__body")!, " ");
		expect(list("qualified").hasAttribute("data-refused")).toBe(true);
		expect(list("new").hasAttribute("data-refused")).toBe(false);
		await press(document.activeElement as HTMLElement, "ArrowRight");
		await press(document.activeElement as HTMLElement, "Enter");
		expect(onmove).not.toHaveBeenCalled();
		expect(await said()).toContain(WHY);
		expect(list("qualified").hasAttribute("data-refused")).toBe(false);
	});

	it("a pointer drop on a refusing column moves nothing", async () => {
		const { container, onmove, list } = guarded();
		list("qualified").getBoundingClientRect = () =>
			({ left: 100, right: 200, top: 0, bottom: 100, width: 100, height: 100 }) as DOMRect;
		const at = (target: EventTarget, type: string, x: number) =>
			target.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					pointerId: 1,
					isPrimary: true,
					clientX: x,
					clientY: x && 50,
				})
			);
		at(container.querySelector(".ca-kanban__body")!, "pointerdown", 0);
		at(document, "pointermove", 150);
		at(document, "pointerup", 150);
		expect(onmove).not.toHaveBeenCalled();
		expect(await said()).toContain(WHY);
	});

	it("disables the destination in the Move to menu, with the reason", async () => {
		const { container, onmove } = guarded();
		await click(byRole(container, "button", { name: "Move Acme to…" }));
		const item = byRole(document.body, "menuitem", { name: /Qualified opportunity/ });
		expect(item.getAttribute("aria-disabled")).toBe("true");
		expect(item.textContent).toContain(WHY);
		await click(item);
		expect(onmove).not.toHaveBeenCalled();
	});

	it("disables the stage in the compact sheet, with the reason", async () => {
		const { container } = guarded({ compact: true });
		await click(byRole(container, "button", { name: "Move Acme to…" }));
		const stage = byRole(document.body, "button", { name: /Qualified opportunity/ });
		expect(stage.hasAttribute("disabled")).toBe(true);
		expect(stage.textContent).toContain(WHY);
	});
});

describe("Kanban overview (#2386)", () => {
	/** Three columns of 100px in a 100px board, scrolled by `at`: happy-dom lays out nothing. */
	const wide = () => {
		const screen = compactBoard({
			compact: false,
			overview: true,
			columns: [...columns, { id: "won", label: "Won", items: [] }],
		});
		const board = screen.container.querySelector<HTMLElement>(".ca-kanban__board")!;
		let at = 0;
		const size = { clientWidth: () => 100, scrollWidth: () => 300, scrollLeft: () => at };
		for (const [name, get] of Object.entries(size)) Object.defineProperty(board, name, { get });
		const box = (left: number) => ({ left, right: left + 100, width: 100 }) as DOMRect;
		board.getBoundingClientRect = () => box(0);
		const shown: string[] = [];
		[...board.querySelectorAll<HTMLElement>("[data-kanban-column]")].forEach((col, i) => {
			col.getBoundingClientRect = () => box(i * 100 - at);
			col.scrollIntoView = () => shown.push(col.dataset.kanbanColumn!);
		});
		const nav = byRole(screen.container, "navigation", { name: "Columns" });
		const scroll = async (to: number) => {
			at = to;
			board.dispatchEvent(new Event("scroll"));
			await tick();
		};
		const current = () =>
			nav.querySelector("[aria-current]")?.textContent?.replace(/\s+/g, " ").trim();
		return { ...screen, board, nav, shown, scroll, current };
	};

	it("a chip scrolls the board to its column and the strip follows the scroll", async () => {
		const { container, nav, shown, scroll, current } = wide();
		await click(byRole(nav, "button", { name: /Qualified/ }));
		expect(shown).toEqual(["qualified"]);
		expect(current()).toContain("Qualified");
		await scroll(100);
		expect(current()).toContain("Qualified");
		await click(byRole(nav, "button", { name: /New/ }));
		await scroll(0);
		expect(current()).toContain("New");
		// The person takes over: the strip follows the board again.
		container.querySelector(".ca-kanban__board")!.dispatchEvent(new Event("wheel"));
		await scroll(200);
		expect(current()).toContain("Won");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("is one Tab stop, walked with the arrows", async () => {
		const { nav } = wide();
		const chips = [...nav.querySelectorAll<HTMLButtonElement>("button")];
		expect(chips.map((c) => c.tabIndex)).toEqual([0, -1, -1]);
		await press(chips[0], "ArrowRight");
		expect(document.activeElement).toBe(chips[1]);
	});
});
