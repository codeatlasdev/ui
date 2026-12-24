import { expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import { click, fill, render, until } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import SortableList from "./SortableList.svelte";

stubPopoverApi();

const menuItem = (text: string) =>
	[...document.querySelectorAll<HTMLElement>("[role=menuitem]")].find((el) =>
		el.textContent?.trim().startsWith(text)
	);
const dialog = () => document.querySelector<HTMLDialogElement>("dialog[open]");

it("moves a row to the position someone types, and asks afresh for the next row", async () => {
	const moves: unknown[] = [];
	const { container } = render(SortableList<string>, {
		items: ["a", "b", "c", "d"],
		getId: (x: string) => x,
		getLabel: (x: string) => x.toUpperCase(),
		label: "Letters",
		onreorder: (m: unknown) => moves.push(m),
		item: createRawSnippet((x: () => string) => ({ render: () => `<span>${x()}</span>` })),
	});
	const ask = async (row: number) => {
		await click(container.querySelectorAll<HTMLElement>(".ca-sortable__menu")[row]);
		await click(await until(() => menuItem("Move to position")));
		return until(dialog);
	};
	const opened = await ask(0);
	expect(opened.textContent).toContain("A");
	expect(opened.querySelector("input")?.value).toBe("1");
	await fill(opened.querySelector("input") as HTMLInputElement, "9");
	expect(opened.querySelector<HTMLButtonElement>("button[type=submit]")?.disabled).toBe(true);
	await fill(opened.querySelector("input") as HTMLInputElement, "3");
	opened.querySelector("form")?.requestSubmit();
	await until(() => !dialog() || null);
	expect(moves).toEqual([{ id: "a", from: 0, to: 2 }]);
	expect((await ask(1)).querySelector("input")?.value).toBe("2");
});
