import { afterEach, expect, it, mock } from "bun:test";
import { createRawSnippet } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Kanban from "./Kanban.svelte";

// Held at the screen's edge a board scrolls to its next stage, and the finger is past the board: let go there, the card went
// back (#2884). The board spans 12 to 390, the last stage 28 to 389, as measured on an iPhone.
const card = createRawSnippet((l: () => unknown) => ({
	render: () => `<span>${(l() as { id: string }).id}</span>`,
}));
const box = (left: number, right: number) => () => new DOMRect(left, 130, right - left, 540);
afterEach(() => mock.restore());

const drop = (x: number, y: number) => {
	const onmove = mock();
	const { container } = render(Kanban, {
		columns: [
			{ id: "new", label: "New", items: [{ id: "a" }] },
			{ id: "won", label: "Won", items: [] },
		],
		getId: (c: unknown) => (c as { id: string }).id,
		card,
		onmove,
		compact: true,
	});
	const board = container.querySelector(".ca-kanban__board") as HTMLElement;
	board.getBoundingClientRect = box(12, 390);
	for (const [id, left, right] of [
		["new", -350, 11],
		["won", 28, 389],
	] as const) {
		const column = container.querySelector(`[data-kanban-column="${id}"]`) as HTMLElement;
		for (const el of [column, ...column.querySelectorAll<HTMLElement>("[data-dnd-container]")])
			el.getBoundingClientRect = box(left, right);
	}
	const at = (target: EventTarget, type: string, clientX: number, clientY: number) =>
		target.dispatchEvent(
			new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, clientX, clientY })
		);
	at(container.querySelector(".ca-kanban__body") as HTMLElement, "pointerdown", 0, 150);
	at(document, "pointermove", x, y);
	at(document, "pointerup", x, y);
	return onmove.mock.calls.map(([m]) => m.to.column);
};

for (const [where, x, y, to] of [
	["in the stage", 200, 200, ["won"]],
	["past the right edge", 395, 200, ["won"]],
	["past the left edge", 2, 200, ["won"]],
	["far from the board", 500, 200, []],
	["below the board", 395, 700, []],
] as const)
	it(`a card let go ${where} ${to.length ? "lands in the stage shown" : "goes back"}`, () => {
		expect(drop(x, y)).toEqual([...to]);
	});
