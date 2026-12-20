import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import { checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Kanban from "./Kanban.svelte";

// DOM layer. The vertical name is painted from `data-label` by kanban.css; its look is checked by hand in a browser.
type Lead = { id: string; name: string; row: string };
const card = createRawSnippet((lead: () => Lead) => ({
	render: () => `<span>${lead().name}</span>`,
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

describe("Kanban rows, folded stage (#1820)", () => {
	it("names the stage in every folded cell, not only in the header strip", async () => {
		const screen = render(Kanban<Lead>, {
			columns,
			rows,
			getId: (l: Lead) => l.id,
			getRow: (l: Lead) => l.row,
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
