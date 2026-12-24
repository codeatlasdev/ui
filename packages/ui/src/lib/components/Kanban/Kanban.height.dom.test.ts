import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Kanban from "./Kanban.svelte";

const board = (props: Record<string, unknown> = {}) =>
	render(Kanban, {
		columns: [{ id: "a", label: "Open", items: [] }],
		getId: (i: { id: string }) => i.id,
		card: createRawSnippet(() => ({ render: () => "<span>c</span>" })),
		...props,
	} as never).container.querySelector<HTMLElement>(".ca-kanban")!;

describe("Kanban height (#2616)", () => {
	// happy-dom lays nothing out: what bounds the board is checked in a browser; this is the opt-out.
	it('grows with its cards only with height="content"', () => {
		expect(board().dataset.height).toBeUndefined();
		expect(board({ height: "content" }).dataset.height).toBe("content");
	});
});
