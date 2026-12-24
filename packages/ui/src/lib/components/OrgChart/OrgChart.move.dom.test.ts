import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	checkA11y,
	click,
	fill,
	press,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import OrgChart from "./OrgChart.svelte";
import { clampZoom } from "./fit.ts";

type P = { id: string; boss?: string; name: string };
const team: P[] = [
	{ id: "ana", name: "Ana" },
	{ id: "bo", boss: "ana", name: "Bo" },
	{ id: "cy", boss: "ana", name: "Cy" },
	{ id: "di", boss: "bo", name: "Dí Souza" },
];
const node = createRawSnippet((p: () => P) => ({ render: () => `<span>${p().name}</span>` }));
function chart(props: object = {}) {
	const moves: [string, string | null][] = [];
	const screen = render(OrgChart, {
		nodes: team,
		getId: (p: P) => p.id,
		parentId: (p: P) => p.boss,
		getLabel: (p: P) => p.name,
		node,
		label: "Team",
		onmove: (m: { item: P; parent: P | null }) => moves.push([m.item.id, m.parent?.id ?? null]),
		...props,
	} as never);
	const card = (id: string) =>
		screen.container.querySelector<HTMLElement>(`[data-node-id="${id}"]`)!;
	const target = (name: string) =>
		[...document.querySelectorAll<HTMLElement>(".ca-org__target")].find((b) =>
			b.textContent!.trim().startsWith(name)
		)!;
	return { ...screen, moves, card, target };
}

describe("OrgChart moving (#2500)", () => {
	it("M opens the list: own team and current parent refused with a reason", async () => {
		const c = chart();
		await press(c.card("bo"), "m");
		await until(() => c.target("Cy"));
		expect(c.target("Ana").getAttribute("aria-disabled")).toBe("true");
		expect(c.target("Ana").textContent).toContain("Already there");
		expect(c.target("Dí").textContent).toContain("own team");
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await click(c.target("Ana"));
		expect(c.moves).toEqual([]);
		await click(c.target("Cy"));
		expect(c.moves).toEqual([["bo", "cy"]]);
	});

	it("the card's button opens the same list; canDrop says why", async () => {
		const c = chart({
			canDrop: (_: P, parent: P | null) => (parent ? "Managers only at the top" : true),
		});
		await click(c.getByRole("button", { name: "Move Dí Souza" }));
		await until(() => c.target("Top level"));
		expect(c.target("Cy").textContent).toContain("Managers only");
		await click(c.target("Top level"));
		expect(c.moves).toEqual([["di", null]]);
	});

	it("has no grip without onmove", () => {
		const c = chart({ onmove: undefined });
		expect(c.container.querySelector(".ca-org__grip")).toBeNull();
	});
});

describe("OrgChart finding and fitting (#2500)", () => {
	it("opens the way to a match, accents ignored", async () => {
		const c = chart({ expanded: ["ana"] });
		expect(c.card("di")).toBeNull();
		await fill(c.container.querySelector("input")!, "di");
		await until(() => c.card("di"));
		expect(c.card("di").getAttribute("aria-selected")).toBe("true");
		expect(c.container.textContent).toContain("1 of 1: Dí Souza");
		await fill(c.container.querySelector("input")!, "zzz");
		expect(c.container.textContent).toContain("Nobody by that name");
		expect(await checkA11y(c.container)).toHaveNoViolations();
	});

	it("never zooms under a readable size", () => {
		expect(clampZoom(0.03)).toBe(0.75);
	});
});
