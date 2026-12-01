import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import type { DndDropEvent } from "./dnd.js";
import LocaleHarness from "./dnd.locale.test.svelte";
import Harness from "./dnd.test.svelte";

const order = (c: Element) => c.querySelector("[data-testid=order]")?.textContent;
const grip = (c: Element, id: string) =>
	c.querySelector(`[data-dnd-item="${id}"] .grip`) as HTMLElement;
const row = (c: Element, id: string) => c.querySelector(`[data-dnd-item="${id}"]`) as HTMLElement;
// One frame of the controlled clock (60 Hz).
const FRAME_MS = 16;
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
// Awaits the condition with Vitest's poll (its timeout is the test's, not a fixed deadline that a starved
// machine outruns).
const waitFor = (fn: () => boolean) => expect.poll(fn, { timeout: 30_000 }).toBe(true);
const live = () =>
	Array.from(document.querySelectorAll("[data-ca-announcer]"))
		.map((el) => el.textContent)
		.join("|");
const key = (el: HTMLElement, k: string) => {
	el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
	return frame();
};

function pointer(type: string, x: number, y: number, pointerType = "mouse", target?: EventTarget) {
	const ev = new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		composed: true,
		clientX: x,
		clientY: y,
		pointerId: 7,
		pointerType,
		isPrimary: true,
		button: 0,
	});
	(target ?? document).dispatchEvent(ev);
}
const center = (el: HTMLElement) => {
	const r = el.getBoundingClientRect();
	return [r.left + r.width / 2, r.top + r.height / 2] as const;
};

describe("dnd sortable (pointer)", () => {
	it("reorders inside a list and reports from/to", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops } });
		const c = screen.container;
		const [x, y] = center(grip(c, "a1"));
		const [, y3] = center(row(c, "a3"));
		pointer("pointerdown", x, y, "mouse", grip(c, "a1"));
		pointer("pointermove", x, y + 10);
		pointer("pointermove", x, y3 + 12);
		await frame();
		expect(document.querySelector(".ca-dnd-overlay")).not.toBeNull();
		pointer("pointerup", x, y3 + 12);
		await frame();
		expect(order(c)).toBe("a:a2,a3,a1 | b:b1,b2");
		expect(drops).toHaveLength(1);
		expect(drops[0]).toMatchObject({
			id: "a1",
			from: { container: "a", index: 0 },
			to: { container: "a", index: 2 },
		});
		expect(document.querySelector(".ca-dnd-overlay")).toBeNull();
		expect(document.querySelector(".ca-dnd-indicator")).toBeNull();
	});

	it("does not start below the threshold, so a click stays a click", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops } });
		const c = screen.container;
		const [x, y] = center(grip(c, "a1"));
		pointer("pointerdown", x, y, "mouse", grip(c, "a1"));
		pointer("pointermove", x + 1, y + 1);
		pointer("pointerup", x + 1, y + 1);
		expect(document.querySelector(".ca-dnd-overlay")).toBeNull();
		expect(drops).toHaveLength(0);
	});

	it("moves an item to another list of the same group", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops } });
		const c = screen.container;
		const [x, y] = center(grip(c, "a2"));
		const [bx, by] = center(row(c, "b1"));
		pointer("pointerdown", x, y, "mouse", grip(c, "a2"));
		pointer("pointermove", x + 10, y);
		pointer("pointermove", bx, by + 14);
		pointer("pointerup", bx, by + 14);
		await frame();
		expect(order(c)).toBe("a:a1,a3 | b:b1,a2,b2");
		expect(drops[0].from.container).toBe("a");
		expect(drops[0].to).toEqual({ container: "b", index: 1 });
	});

	it("does not re-render the items while moving (same DOM nodes, no order change)", async () => {
		const screen = await render(Harness, {});
		const c = screen.container;
		const before = row(c, "a1");
		const [x, y] = center(grip(c, "a1"));
		pointer("pointerdown", x, y, "mouse", grip(c, "a1"));
		pointer("pointermove", x, y + 30);
		pointer("pointermove", x, y + 70);
		await frame();
		expect(order(c)).toBe("a:a1,a2,a3 | b:b1,b2");
		expect(row(c, "a1")).toBe(before);
		expect(before.hasAttribute("data-dnd-dragging")).toBe(true);
		pointer("pointerup", x, y + 70);
	});

	it("Escape during a pointer drag cancels without calling onDrop", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops } });
		const c = screen.container;
		const [x, y] = center(grip(c, "a1"));
		pointer("pointerdown", x, y, "mouse", grip(c, "a1"));
		pointer("pointermove", x, y + 60);
		document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
		await frame();
		expect(order(c)).toBe("a:a1,a2,a3 | b:b1,b2");
		expect(drops).toHaveLength(0);
		expect(document.documentElement.hasAttribute("data-dnd-active")).toBe(false);
		// The overlay flies back to its slot, then goes away.
		await waitFor(() => document.querySelector(".ca-dnd-overlay") === null);
	});

	it("only the handle starts a drag when `handle` is set", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops, handle: true } });
		const c = screen.container;
		const [x, y] = center(row(c, "a1"));
		// The row itself (outside .grip) is the same box here, so aim at the list padding instead.
		const list = c.querySelector("ul") as HTMLElement;
		const r = list.getBoundingClientRect();
		pointer("pointerdown", r.left + 3, r.top + 3, "mouse", list);
		pointer("pointermove", r.left + 3, r.top + 40);
		expect(document.querySelector(".ca-dnd-overlay")).toBeNull();
		pointer("pointerup", r.left + 3, r.top + 40);
		pointer("pointerdown", x, y, "mouse", grip(c, "a1"));
		pointer("pointermove", x, y + 40);
		expect(document.querySelector(".ca-dnd-overlay")).not.toBeNull();
		pointer("pointerup", x, y + 40);
	});
});

afterEach(() => {
	vi.useRealTimers();
});

describe("dnd touch", () => {
	it("press and hold starts the drag; an early move is a scroll and gives up", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops } });
		const c = screen.container;
		const [x, y] = center(grip(c, "a1"));
		// The 350 ms hold is a plain setTimeout armed at pointerdown: a fake clock installed before it
		// owns it, so "an early move gives up for good" is proven by advancing far past the hold.
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		pointer("pointerdown", x, y, "touch", grip(c, "a1"));
		pointer("pointermove", x, y + 30, "touch");
		await vi.advanceTimersByTimeAsync(2000);
		expect(document.querySelector(".ca-dnd-overlay")).toBeNull();
		vi.useRealTimers();

		pointer("pointerdown", x, y, "touch", grip(c, "a1"));
		expect(row(c, "a1").hasAttribute("data-dnd-pressing")).toBe(true);
		await waitFor(() => document.querySelector(".ca-dnd-overlay") !== null);
		const [, y3] = center(row(c, "a3"));
		pointer("pointermove", x, y3 + 12, "touch");
		pointer("pointerup", x, y3 + 12, "touch");
		await frame();
		expect(order(c)).toBe("a:a2,a3,a1 | b:b1,b2");
	});
});

describe("dnd touch handle without hold (#742)", () => {
	it("touchHold: false starts a touch drag from the handle after the threshold, no hold", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops, handle: true, touchHold: false } });
		const c = screen.container;
		const [x, y] = center(grip(c, "a1"));
		pointer("pointerdown", x, y, "touch", grip(c, "a1"));
		expect(row(c, "a1").hasAttribute("data-dnd-pressing")).toBe(false);
		pointer("pointermove", x, y + 30, "touch");
		expect(document.querySelector(".ca-dnd-overlay")).not.toBeNull();
		const [, y3] = center(row(c, "a3"));
		pointer("pointermove", x, y3 + 12, "touch");
		pointer("pointerup", x, y3 + 12, "touch");
		await frame();
		expect(order(c)).toBe("a:a2,a3,a1 | b:b1,b2");
	});

	it("the default still needs the hold: an early move is a scroll", async () => {
		const screen = await render(Harness, { props: { handle: true } });
		const c = screen.container;
		const [x, y] = center(grip(c, "a1"));
		pointer("pointerdown", x, y, "touch", grip(c, "a1"));
		pointer("pointermove", x, y + 30, "touch");
		expect(document.querySelector(".ca-dnd-overlay")).toBeNull();
		pointer("pointerup", x, y + 30, "touch");
	});
});

describe("dnd keyboard", () => {
	it("Space lifts, arrows move, Enter drops, with announcements", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops } });
		const c = screen.container;
		const g = grip(c, "a1");
		g.focus();
		await key(g, " ");
		await waitFor(() => live().includes("Lifted a1, position 1 of 3"));
		await key(g, "ArrowDown");
		await key(g, "ArrowDown");
		await waitFor(() => live().includes("a1, position 3 of 3"));
		expect(order(c)).toBe("a:a1,a2,a3 | b:b1,b2");
		await key(g, "Enter");
		await waitFor(() => order(c) === "a:a2,a3,a1 | b:b1,b2");
		await waitFor(() => live().includes("Dropped a1, position 3 of 3"));
		expect(drops[0].to).toEqual({ container: "a", index: 2 });
	});

	it("focus follows the item after a drop re-renders the list", async () => {
		const screen = await render(Harness, {});
		const c = screen.container;
		grip(c, "a1").focus();
		await key(grip(c, "a1"), " ");
		await key(grip(c, "a1"), "ArrowDown");
		await key(grip(c, "a1"), "Enter");
		await waitFor(() => order(c) === "a:a2,a1,a3 | b:b1,b2");
		await waitFor(() => document.activeElement === grip(c, "a1"));
	});

	it("Escape cancels and announces; focus stays on the handle", async () => {
		const screen = await render(Harness, {});
		const c = screen.container;
		const g = grip(c, "a2");
		g.focus();
		await key(g, " ");
		await key(g, "ArrowUp");
		await key(g, "Escape");
		expect(order(c)).toBe("a:a1,a2,a3 | b:b1,b2");
		await waitFor(() => live().includes("Cancelled. a2 returned to its place."));
		expect(document.activeElement).toBe(g);
	});

	it("ArrowRight moves the item to the next list", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops } });
		const c = screen.container;
		const g = grip(c, "a1");
		g.focus();
		await key(g, " ");
		await key(g, "ArrowRight");
		await waitFor(() => live().includes("List b"));
		await key(g, "Enter");
		await waitFor(() => (order(c) ?? "").startsWith("a:a2,a3 | b:a1,b1,b2"));
		expect(drops[0].to.container).toBe("b");
	});
});

describe("dnd drop zones", () => {
	it("dropping on a zone reports the zone and highlights it while over", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops, zone: true } });
		const c = screen.container;
		const [x, y] = center(grip(c, "a3"));
		const zoneEl = c.querySelector("[data-dnd-zone]") as HTMLElement;
		const [zx, zy] = center(zoneEl);
		pointer("pointerdown", x, y, "mouse", grip(c, "a3"));
		pointer("pointermove", x + 12, y);
		pointer("pointermove", zx, zy);
		expect(zoneEl.hasAttribute("data-dnd-over")).toBe(true);
		pointer("pointerup", zx, zy);
		await frame();
		expect(zoneEl.hasAttribute("data-dnd-over")).toBe(false);
		expect(drops[0]).toMatchObject({ id: "a3", to: { container: "trash", index: 0 } });
		expect(order(c)).toBe("a:a1,a2 | b:b1,b2");
	});
});

describe("dnd a11y and motion", () => {
	it("has no axe violations idle and while a keyboard drag is active", async () => {
		const screen = await render(Harness, { props: { zone: true } });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		const g = grip(screen.container, "a1");
		g.focus();
		await key(g, " ");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await key(g, "Escape");
	});

	it("announces in the active locale", async () => {
		const screen = await render(LocaleHarness, { props: { locale: "pt-BR" } });
		const g = grip(screen.container, "a1");
		g.focus();
		await key(g, " ");
		await waitFor(() => live().includes("a1 pego, posição 1 de 3."));
		expect(
			document.getElementById(g.getAttribute("aria-describedby") as string)?.textContent
		).toContain("Pressione Espaço");
		await key(g, "Escape");
		await waitFor(() => live().includes("Cancelado. a1 voltou ao lugar."));
	});

	it("handles expose the instructions through aria-describedby", async () => {
		const screen = await render(Harness, {});
		const g = grip(screen.container, "a1");
		const id = g.getAttribute("aria-describedby") as string;
		expect(document.getElementById(id)?.textContent).toContain("Press Space to lift");
	});
});

describe("dnd drop: container", () => {
	it("draws no insertion line, highlights the list and always drops at index 0", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops, container: true } });
		const c = screen.container;
		const [x, y] = center(grip(c, "a1"));
		const [bx, by] = center(row(c, "b2"));
		pointer("pointerdown", x, y, "mouse", grip(c, "a1"));
		pointer("pointermove", x, y + 10);
		pointer("pointermove", bx, by + 12); // lower half of the last card: "position" would pick index 2
		await frame();
		const ind = document.querySelector(".ca-dnd-indicator") as HTMLElement | null;
		expect(!ind || ind.hidden).toBe(true);
		expect(c.querySelector("[data-dnd-container=b]")?.hasAttribute("data-dnd-over")).toBe(true);
		pointer("pointerup", bx, by + 12);
		await frame();
		expect(drops).toHaveLength(1);
		expect(drops[0].to).toEqual({ container: "b", index: 0 });
		expect(order(c)).toBe("a:a2,a3 | b:a1,b1,b2");
	});

	it("keyboard Up/Down inside the list stays on index 0 and Left/Right still changes list", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops, container: true } });
		const c = screen.container;
		grip(c, "a2").focus();
		await key(grip(c, "a2"), " ");
		await key(grip(c, "a2"), "ArrowDown");
		await key(grip(c, "a2"), "ArrowRight");
		await key(grip(c, "a2"), "Enter");
		await frame();
		expect(drops[0].to).toEqual({ container: "b", index: 0 });
	});

	it("keyboard and touch drags announce the target container, without a line", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops, container: true } });
		const c = screen.container;
		const g = grip(c, "a1");
		g.focus();
		await key(g, " ");
		await key(g, "ArrowRight");
		await waitFor(() => live().includes("List b"));
		const ind = document.querySelector(".ca-dnd-indicator") as HTMLElement | null;
		expect(!ind || ind.hidden).toBe(true);
		await key(g, "Enter");
		await waitFor(() => live().includes("Dropped a1 in List b"));

		const [x, y] = center(grip(c, "a2"));
		const [bx, by] = center(row(c, "b1"));
		pointer("pointerdown", x, y, "touch", grip(c, "a2"));
		await waitFor(() => document.querySelector(".ca-dnd-overlay") !== null);
		pointer("pointermove", bx, by, "touch");
		await frame();
		expect(c.querySelector("[data-dnd-container=b]")?.hasAttribute("data-dnd-over")).toBe(true);
		const ind2 = document.querySelector(".ca-dnd-indicator") as HTMLElement | null;
		expect(!ind2 || ind2.hidden).toBe(true);
		pointer("pointerup", bx, by, "touch");
		await frame();
		expect(drops.at(-1)?.to).toEqual({ container: "b", index: 0 });
	});
});

describe("dnd scroller (board edge auto-scroll)", () => {
	// The speed is px per second on the frames' own clock, so it is measured on a controlled one (16 ms a
	// frame, as in the test below) and not as px per wall-clock ms, which the poll interval and every
	// slow frame move (#1531).
	it("scrolls the board sideways, faster the closer the pointer is to the edge", async () => {
		const screen = await render(Harness, {
			props: { scroller: true, initial: { a: ["a1", "a2"], b: ["b1"], c: ["c1"], d: ["d1"] } },
		});
		const c = screen.container;
		const board = c.querySelector("[data-testid=board]") as HTMLElement;
		expect(board.scrollWidth).toBeGreaterThan(board.clientWidth);
		const br = board.getBoundingClientRect();
		const [x, y] = center(grip(c, "a1"));
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
		try {
			pointer("pointerdown", x, y, "mouse", grip(c, "a1"));
			pointer("pointermove", x, y + 6);
			// px per second over 10 frames of 16 ms.
			const speedAt = async (px: number) => {
				board.scrollLeft = 0;
				pointer("pointermove", px, br.top + 20);
				await vi.advanceTimersByTimeAsync(FRAME_MS);
				const from = board.scrollLeft;
				await vi.advanceTimersByTimeAsync(10 * FRAME_MS);
				return ((board.scrollLeft - from) / (10 * FRAME_MS)) * 1000;
			};
			// 40 px from the edge the zone is 48 px wide: proximity 1/6, so the 60 px/s floor. 4 px from it: 756 px/s.
			const slow = await speedAt(br.right - 40);
			const fast = await speedAt(br.right - 4);
			expect(slow).toBeGreaterThan(50);
			expect(slow).toBeLessThan(75);
			expect(fast).toBeGreaterThan(700);
			expect(fast).toBeLessThan(800);
			pointer("pointerup", br.right - 4, br.top + 20);
		} finally {
			vi.useRealTimers();
		}
	});

	// #1049 defect 3: the board sits inside the page gutter, so a pointer pushed to the screen edge
	// leaves the board's box exactly where the person pushes. Past the edge is proximity 1.
	// #1531: the speed is px per second (the step is the time since the last frame, up to 50 ms), so the
	// distance over "the same number of frames" depends on how long those frames took: one slow frame in
	// the first measurement made the edge look faster than past it. The frames run on a controlled clock,
	// 16 ms each, so the same time passes in every measurement.
	it("keeps scrolling at full speed with the pointer past the board's edge", async () => {
		const screen = await render(Harness, {
			props: { scroller: true, initial: { a: ["a1", "a2"], b: ["b1"], c: ["c1"], d: ["d1"] } },
		});
		const c = screen.container;
		const board = c.querySelector("[data-testid=board]") as HTMLElement;
		const br = board.getBoundingClientRect();
		const [x, y] = center(grip(c, "a1"));
		vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
		try {
			pointer("pointerdown", x, y, "mouse", grip(c, "a1"));
			pointer("pointermove", x, y + 6);
			const max = board.scrollWidth - board.clientWidth;
			const travel = async (px: number, start: number) => {
				board.scrollLeft = start;
				pointer("pointermove", px, br.top + 20);
				await vi.advanceTimersByTimeAsync(FRAME_MS); // the first frame after a move sets the clock
				const from = board.scrollLeft;
				await vi.advanceTimersByTimeAsync(4 * FRAME_MS);
				return Math.abs(board.scrollLeft - from);
			};
			expect(max).toBeGreaterThan(200);
			const edge = await travel(br.right - 1, 0);
			const past = await travel(br.right + 28, 0);
			// 4 frames of 16 ms: at the edge (proximity 47/48) 863 px/s, past it the top 900 px/s.
			expect(edge).toBeGreaterThanOrEqual(53);
			expect(past).toBeGreaterThanOrEqual(56);
			expect(past).toBeGreaterThanOrEqual(edge);
			// And back towards the start, past the left edge.
			expect(await travel(br.left - 28, max)).toBeGreaterThanOrEqual(56);
			pointer("pointerup", br.right + 28, br.top + 20);
		} finally {
			vi.useRealTimers();
		}
	});
});

describe("dnd keyboard across columns", () => {
	it("Left/Right keep the index and an empty column receives the card", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, {
			props: { drops, initial: { a: ["a1", "a2", "a3"], b: [], c: ["c1"] } },
		});
		const c = screen.container;
		grip(c, "a2").focus();
		await key(grip(c, "a2"), " ");
		await key(grip(c, "a2"), "ArrowRight");
		await key(grip(c, "a2"), "ArrowRight");
		expect(live()).toContain("List c");
		await key(grip(c, "a2"), "ArrowLeft");
		await key(grip(c, "a2"), "Enter");
		await frame();
		expect(drops[0].to).toEqual({ container: "b", index: 0 });
		expect(order(c)).toBe("a:a1,a3 | b:a2 | c:c1");
	});
});
