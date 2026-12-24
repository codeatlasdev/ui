import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import OrgChart from "./OrgChart.svelte";
import { orgForest, type OrgNode } from "./forest.ts";

type P = { id: string; boss?: string; name: string };
const team: P[] = [
	{ id: "ana", name: "Ana" },
	{ id: "bo", boss: "ana", name: "Bo" },
	{ id: "cy", boss: "ana", name: "Cy" },
	{ id: "di", boss: "bo", name: "Di" },
];
const node = createRawSnippet((p: () => P) => ({ render: () => `<span>${p().name}</span>` }));
const chart = (props: object = {}) =>
	render(OrgChart, {
		nodes: team,
		getId: (p: P) => p.id,
		parentId: (p: P) => p.boss,
		node,
		label: "Team",
		...props,
	} as never);
const focused = () => (document.activeElement as HTMLElement).dataset.nodeId;
const at = (c: HTMLElement, id: string) => c.querySelector<HTMLElement>(`[data-node-id="${id}"]`)!;
const ids = (list: OrgNode<P>[]): string[] => list.flatMap((n) => [n.id, ...ids(n.children)]);

describe("orgForest (#2500)", () => {
	it("keeps every row once through cycles, orphans and repeats", () => {
		const rows: P[] = [
			{ id: "a", boss: "b", name: "" },
			{ id: "b", boss: "a", name: "" },
			{ id: "c", boss: "ghost", name: "" },
			{ id: "d", boss: "d", name: "" },
			{ id: "c", name: "again" },
		];
		const forest = orgForest(
			rows,
			(p) => p.id,
			(p) => p.boss
		);
		expect(ids(forest).sort()).toEqual(["a", "b", "c", "d"]);
		expect(forest.map((n) => n.id)).toEqual(["b", "c", "d"]);
	});
});

describe("OrgChart (#2500)", () => {
	it("is a tree in a list on a narrow box, walked by the arrows", async () => {
		const { container } = chart();
		expect(container.querySelector(".ca-org")!.getAttribute("data-layout")).toBe("list");
		expect(await checkA11y(container)).toHaveNoViolations();
		await press(at(container, "ana"), "ArrowDown");
		expect(focused()).toBe("bo");
		await press(at(container, "bo"), "ArrowLeft");
		expect(at(container, "di")).toBeNull();
		await press(at(container, "bo"), "ArrowRight");
		expect(at(container, "di")).not.toBeNull();
	});

	it("moves between peers in the chart and has a fit button", async () => {
		const { container, getByRole } = chart({ layout: "chart" });
		expect(getByRole("button", { name: "Fit" })).not.toBeNull();
		await press(at(container, "bo"), "ArrowRight");
		expect(focused()).toBe("cy");
		await press(at(container, "cy"), "ArrowUp");
		expect(focused()).toBe("ana");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("chooses with Enter and with a press", async () => {
		const chosen: string[] = [];
		const { container } = chart({ onselect: (p: P) => chosen.push(p.id) });
		await press(at(container, "cy"), "Enter");
		await click(at(container, "di").querySelector("span")!);
		expect(chosen).toEqual(["cy", "di"]);
	});

	it("has a loading and an empty state", async () => {
		const loading = chart({ loading: true });
		expect(loading.getByRole("status").textContent).toContain("Loading");
		const empty = chart({ nodes: [] });
		expect(empty.container.textContent).toContain("Nobody here yet");
		for (const s of [loading, empty]) expect(await checkA11y(s.container)).toHaveNoViolations();
	});
});
