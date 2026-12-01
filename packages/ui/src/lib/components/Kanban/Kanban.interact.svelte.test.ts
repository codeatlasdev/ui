import { describe, expect, it } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { touchTarget } from "../../../../tests/touch-target";
import { VIEWPORTS } from "../../../../tests/viewports";
import type { KanbanMove, KanbanMoveMany } from "./Kanban.svelte";
import Harness from "./KanbanInteract.test.svelte";

type Card = { id: string; title: string };
type Move = KanbanMove<Card> | KanbanMoveMany<Card>;
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const board = () => document.querySelector(".ca-kanban__board") as HTMLElement;
const list = (id: string) => document.querySelector(`[data-dnd-container="${id}"]`) as HTMLElement;
const body = (id: string) =>
	document.querySelector(`[data-card-id="${id}"] .ca-kanban__body`) as HTMLElement;
const li = (id: string) => document.querySelector(`[data-card-id="${id}"]`) as HTMLElement;
const ids = (c: string) =>
	[...list(c).querySelectorAll("[data-dnd-item]")].map((e) => e.getAttribute("data-dnd-item"));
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
const wheel = (x: number, y: number, deltaX: number, deltaY: number) =>
	cdp().send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX, deltaY });
const mouse = (type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number, y: number) =>
	cdp().send("Input.dispatchMouseEvent", {
		type,
		x,
		y,
		button: type === "mouseMoved" ? "none" : "left",
		buttons: type === "mouseReleased" ? 0 : 1,
		clickCount: type === "mouseMoved" ? 0 : 1,
	});

describe("Kanban wheel, native by default (#1043)", () => {
	it("a vertical wheel over the background leaves the board, deltaX moves it", async () => {
		await page.viewport(800, 700);
		await render(Harness);
		expect(board().scrollWidth).toBeGreaterThan(board().clientWidth + 100);
		const a = document.querySelector("[data-kanban-column='a']") as HTMLElement;
		const b = document.querySelector("[data-kanban-column='b']") as HTMLElement;
		const x = (a.getBoundingClientRect().right + b.getBoundingClientRect().left) / 2;
		const y = a.getBoundingClientRect().top + 120;
		for (let i = 0; i < 4; i++) await wheel(x, y, 0, 60);
		await frame();
		await frame();
		expect(board().scrollLeft).toBe(0);
		for (let i = 0; i < 4; i++) await wheel(x, y, 60, 0);
		await expect.poll(() => board().scrollLeft, { timeout: 5000 }).toBeGreaterThan(100);
	});

	it("Shift+wheel over a card pans the board, not the list", async () => {
		await page.viewport(800, 700);
		await render(Harness);
		const [x, y] = center(body("a2"));
		for (let i = 0; i < 3; i++) {
			await cdp().send("Input.dispatchMouseEvent", {
				type: "mouseWheel",
				x,
				y,
				deltaX: 0,
				deltaY: 40,
				modifiers: 8,
			});
			await frame();
		}
		expect(list("a").scrollTop).toBe(0);
		expect(board().scrollLeft).toBeGreaterThan(60);
	});

	it("wheelPan=horizontal brings the old pan back", async () => {
		await page.viewport(800, 700);
		await render(Harness, { wheelPan: "horizontal" });
		const a = document.querySelector("[data-kanban-column='a']") as HTMLElement;
		const b = document.querySelector("[data-kanban-column='b']") as HTMLElement;
		const x = (a.getBoundingClientRect().right + b.getBoundingClientRect().left) / 2;
		for (let i = 0; i < 4; i++) await wheel(x, a.getBoundingClientRect().top + 120, 0, 60);
		await expect.poll(() => board().scrollLeft, { timeout: 5000 }).toBeGreaterThan(100);
	});

	it("the edge fade is opt-in, and the list reserves its scrollbar gutter", async () => {
		await page.viewport(800, 700);
		await render(Harness);
		await waitFor(() => document.querySelector<HTMLElement>(".ca-kanban")?.dataset.fade === "end");
		expect(getComputedStyle(board()).maskImage).toBe("none");
		expect(getComputedStyle(list("a")).scrollbarGutter).toContain("stable");
	});
});

describe("Kanban drag: clone, cancel, auto-scroll (#1043)", () => {
	it("the held card is a fixed clone at full opacity; the original stays as placeholder", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		const [x, y] = center(body("a1"));
		pointer("pointerdown", x, y, body("a1"));
		pointer("pointermove", x + 3, y);
		expect(document.querySelector(".ca-dnd-overlay")).toBeNull();
		pointer("pointermove", x + 12, y + 6);
		await frame();
		const clone = document.querySelector(".ca-dnd-overlay") as HTMLElement;
		const cs = getComputedStyle(clone);
		expect(cs.position).toBe("fixed");
		expect(cs.opacity).toBe("1");
		// One 1px ring, no offset or blur (the shared overlay carries a large shadow).
		expect(cs.boxShadow).toMatch(/^[^,]+ 0px 0px 0px 1px$/);
		expect(li("a1").hasAttribute("data-dnd-dragging")).toBe(true);
		expect(ids("a")).toContain("a1");
		pointer("pointerup", x + 12, y + 6);
	});

	it("Escape after a pointer drag leaves the data exactly as it was", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		await render(Harness, { moves, drop: "position" });
		const before = ["a", "b", "c", "d", "e"].map((c) => ids(c).join());
		const [x, y] = center(body("a1"));
		const [tx, ty] = center(list("b"));
		pointer("pointerdown", x, y, body("a1"));
		pointer("pointermove", x + 12, y + 6);
		pointer("pointermove", tx, ty);
		await frame();
		document.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
		);
		pointer("pointerup", tx, ty);
		// The clone glides back to its place before it goes.
		await waitFor(() => document.querySelector(".ca-dnd-overlay") === null);
		expect(moves).toHaveLength(0);
		expect(["a", "b", "c", "d", "e"].map((c) => ids(c).join())).toEqual(before);
	});

	it("a real pointer held at the right edge scrolls the board, capped near 900px/s", {
		timeout: 30_000,
	}, async () => {
		await page.viewport(800, 700);
		await render(Harness);
		const [x, y] = center(body("b0"));
		await mouse("mousePressed", x, y);
		await mouse("mouseMoved", x + 12, y);
		const r = board().getBoundingClientRect();
		// The speed is the distance the board moved over the frame time, each frame counted at most 50 ms as
		// the scroller counts it (dt cap): a starved machine paints few frames but never changes how far one
		// frame moves the board. The sampler starts before the pointer reaches the edge, so no scroll is missed.
		let last = 0;
		let at = board().scrollLeft;
		let moved = 0;
		let time = 0;
		let on = true;
		const sample = (t: number) => {
			const x = board().scrollLeft;
			if (last) {
				moved += x - at;
				time += Math.min(t - last, 50);
			}
			at = x;
			last = t;
			if (on) requestAnimationFrame(sample);
		};
		requestAnimationFrame(sample);
		await mouse("mouseMoved", r.right - 1, y);
		await expect.poll(() => moved, { timeout: 25_000 }).toBeGreaterThan(150);
		on = false;
		const speed = (moved / time) * 1000;
		await mouse("mouseReleased", r.right - 1, y);
		expect(speed).toBeGreaterThan(100);
		expect(speed).toBeLessThan(1000);
	});

	it("a real pointer held at the bottom of a list scrolls that list", {
		timeout: 30_000,
	}, async () => {
		await page.viewport(800, 700);
		await render(Harness);
		const [x, y] = center(body("a1"));
		await mouse("mousePressed", x, y);
		await mouse("mouseMoved", x + 3, y + 12);
		const r = list("a").getBoundingClientRect();
		await mouse("mouseMoved", x + 3, r.bottom - 2);
		await expect.poll(() => list("a").scrollTop, { timeout: 25_000 }).toBeGreaterThan(200);
		await mouse("mouseReleased", x + 3, r.bottom - 2);
		expect(board().scrollLeft).toBe(0);
	});

	it("autoScroll=false turns the edge scroll off", async () => {
		await page.viewport(800, 700);
		await render(Harness, { autoScroll: false });
		const [x, y] = center(body("b0"));
		await mouse("mousePressed", x, y);
		await mouse("mouseMoved", x + 12, y);
		await mouse("mouseMoved", board().getBoundingClientRect().right - 1, y);
		for (let i = 0; i < 20; i++) await frame();
		await mouse("mouseReleased", x, y);
		expect(board().scrollLeft).toBe(0);
	});
});

describe("Kanban multiple selection (#1043)", () => {
	it("X selects one, Shift+X adds, Ctrl+A takes the column, Escape clears, announced", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const changes: string[][] = [];
		const screen = await render(Harness, { selection: "multiple", changes });
		body("a0").focus();
		await press(body("a0"), "x");
		expect(li("a0").hasAttribute("data-selected")).toBe(true);
		await press(body("a1"), "X", { shiftKey: true });
		expect(changes.at(-1)).toEqual(["a0", "a1"]);
		await announced("2 selected");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await press(body("a2"), "x");
		expect(changes.at(-1)).toEqual(["a2"]);
		await press(body("b0"), "a", { ctrlKey: true });
		expect(changes.at(-1)).toEqual(["b0", "b1", "b2"]);
		await press(body("b0"), "Escape");
		expect(changes.at(-1)).toEqual([]);
		expect(document.querySelector("[data-selected]")).toBeNull();
	});

	it("Shift+click adds a card and an action bar shows the count with a clear button", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const changes: string[][] = [];
		const screen = await render(Harness, { selection: "multiple", changes });
		body("a0").dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true })
		);
		body("a3").dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true })
		);
		await frame();
		expect(changes.at(-1)).toEqual(["a0", "a3"]);
		expect(document.querySelector(".ca-kanban__selcount")?.textContent).toBe("2 selected");
		await screen.getByRole("button", { name: "Clear selection" }).click();
		expect(changes.at(-1)).toEqual([]);
		expect(document.querySelector(".ca-kanban__selbar")).toBeNull();
	});

	it("dragging a selected card moves every selected card, onmove gets the list", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		await render(Harness, { selection: "multiple", moves });
		await press(body("a0"), "x");
		await press(body("a1"), "x", { shiftKey: true });
		const [x, y] = center(body("a0"));
		const [tx, ty] = center(list("c"));
		pointer("pointerdown", x, y, body("a0"));
		pointer("pointermove", x + 12, y + 6);
		pointer("pointermove", tx, ty);
		await frame();
		pointer("pointerup", tx, ty);
		await waitFor(() => moves.length === 1);
		const m = moves[0] as KanbanMoveMany<Card>;
		expect(m.cards.map((c) => c.id)).toEqual(["a0", "a1"]);
		expect(m.fromEach).toEqual([
			{ column: "a", index: 0 },
			{ column: "a", index: 1 },
		]);
		expect(m.card.id).toBe("a0");
		expect(m.to.column).toBe("c");
		await waitFor(() => ids("c").join() === "c0,c1,a0,a1" || ids("c").join() === "a0,a1,c0,c1");
		expect(document.querySelector("[data-selected]")).toBeNull();
	});

	it("a card dragged without selecting it moves alone, selection kept", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		await render(Harness, { selection: "multiple", moves });
		await press(body("a0"), "x");
		await press(body("a1"), "x", { shiftKey: true });
		const [x, y] = center(body("a5"));
		const [tx, ty] = center(list("c"));
		pointer("pointerdown", x, y, body("a5"));
		pointer("pointermove", x + 12, y + 6);
		pointer("pointermove", tx, ty);
		await frame();
		pointer("pointerup", tx, ty);
		await waitFor(() => moves.length === 1);
		expect("cards" in moves[0]).toBe(false);
		expect(li("a0").hasAttribute("data-selected")).toBe(true);
	});

	it("a controlled selection follows the app, and touch gets 44px checkboxes", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const changes: string[][] = [];
		const screen = await render(Harness, { selection: "multiple", changes, controlled: true });
		const box = document.querySelector(".ca-kanban__select") as HTMLElement;
		expect(box.getBoundingClientRect().width).toBeGreaterThanOrEqual(touchTarget());
		box.click();
		await frame();
		expect(changes.at(-1)).toHaveLength(1);
		expect(box.getAttribute("aria-pressed")).toBe("true");
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("selection=none ignores X", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const changes: string[][] = [];
		await render(Harness, { changes });
		await press(body("a0"), "x");
		expect(changes).toEqual([]);
		expect(document.querySelector("[data-selected]")).toBeNull();
	});
});

describe("Kanban shortcuts and peek (#1043)", () => {
	it("Alt+Shift+Down and Up send a card to the bottom and the top (drop=position)", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		await render(Harness, { moves, drop: "position" });
		await press(body("a1"), "ArrowDown", { altKey: true, shiftKey: true });
		await waitFor(() => moves.length === 1);
		expect(moves[0].to).toEqual({ column: "a", index: 29 });
		await waitFor(() => ids("a").at(-1) === "a1");
		await press(body("a1"), "ArrowUp", { altKey: true, shiftKey: true });
		await waitFor(() => moves.length === 2);
		expect(moves[1].to).toEqual({ column: "a", index: 0 });
		await announced("moved to the top");
	});

	it("without drop=position the top and bottom shortcuts do nothing", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const moves: Move[] = [];
		await render(Harness, { moves });
		await press(body("a1"), "ArrowDown", { altKey: true, shiftKey: true });
		await frame();
		expect(moves).toHaveLength(0);
	});

	it("Home and End focus the first and last card, PageDown scrolls the list", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness);
		body("a5").focus();
		await press(body("a5"), "End");
		expect(document.activeElement).toBe(body("a29"));
		await press(body("a29"), "Home");
		expect(document.activeElement).toBe(body("a0"));
		await press(body("a0"), "PageDown");
		await expect.poll(() => list("a").scrollTop, { timeout: 5000 }).toBeGreaterThan(100);
	});

	it("Shift+Right scrolls the board by a column", async () => {
		await page.viewport(800, 700);
		await render(Harness);
		await press(body("a0"), "ArrowRight", { shiftKey: true });
		await expect.poll(() => board().scrollLeft, { timeout: 5000 }).toBeGreaterThan(150);
	});

	it("Space opens the peek dialog, Escape closes it, Enter still lifts", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const screen = await render(Harness, { withPeek: true });
		body("b1").focus();
		await press(body("b1"), " ");
		const dialog = document.querySelector<HTMLElement>("[role=dialog].ca-kanban__peek");
		expect(dialog?.textContent).toContain("Peek: B card 1");
		expect(dialog?.getAttribute("aria-modal")).toBe("false");
		expect(body("b1").getAttribute("aria-expanded")).toBe("true");
		expect(li("b1").hasAttribute("data-dnd-dragging")).toBe(false);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
		await press(body("b1"), "Escape");
		expect(document.querySelector(".ca-kanban__peek")).toBeNull();
		expect(document.activeElement).toBe(body("b1"));
		await press(body("b1"), "Enter");
		await announced("Lifted");
		expect(li("b1").hasAttribute("data-dnd-dragging")).toBe(true);
	});

	it("a press outside closes the peek; a link card keeps Enter for the link", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		await render(Harness, { withPeek: true, hrefs: true });
		await press(body("b1"), " ");
		expect(document.querySelector(".ca-kanban__peek")).not.toBeNull();
		pointer("pointerdown", 2, 2, document.body);
		await frame();
		expect(document.querySelector(".ca-kanban__peek")).toBeNull();
		await press(body("b1"), "Enter");
		expect(li("b1").hasAttribute("data-dnd-dragging")).toBe(false);
	});
});

describe("Kanban card properties (#1041)", () => {
	const shown = (id: string) =>
		[...li(id).querySelectorAll("[data-prop]")].map((e) => e.getAttribute("data-prop"));

	it("visible(key) in the card state follows the properties set; without it all are on", async () => {
		await page.viewport(...VIEWPORTS.desktop);
		const a = await render(Harness);
		expect(shown("b0")).toEqual(["phone", "owner"]);
		a.unmount();
		await render(Harness, { properties: { phone: true, owner: false } });
		expect(shown("b0")).toEqual(["phone"]);
	});
});
