import { describe, expect, it } from "bun:test";
import { createRawSnippet } from "svelte";
import {
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import TreeView from "./TreeView.svelte";

const nodes = [
	{ id: "readme", label: "readme.md" },
	{ id: "src", label: "src", children: [{ id: "reports", label: "reports" }] },
	{ id: "release", label: "release.yml" },
];
const focused = () => (document.activeElement as HTMLElement).dataset.nodeId;
const at = (c: HTMLElement, id: string) => {
	const el = c.querySelector<HTMLElement>(`[data-node-id="${id}"]`)!;
	el.focus();
	return el;
};

describe("TreeView type-ahead (#2686)", () => {
	it("goes to the next visible match, wraps and skips closed children", async () => {
		const { container } = render(TreeView, { nodes, "aria-label": "Files" });
		await press(at(container, "readme"), "r");
		expect(focused()).toBe("release");
		await press(document.activeElement as HTMLElement, "r");
		expect(focused()).toBe("readme");
	});

	it("keeps the current row while the typed word still matches it", async () => {
		const { container } = render(TreeView, { nodes, "aria-label": "Files", expanded: ["src"] });
		await press(at(container, "src"), "r");
		expect(focused()).toBe("reports");
		await press(document.activeElement as HTMLElement, "e");
		expect(focused()).toBe("reports");
	});
});

describe("TreeView rows of your own (#2514)", () => {
	const item = createRawSnippet((node: () => { label: string; total: string }) => ({
		render: () =>
			`<span>${node().label} <b>${node().total}</b> <button type="button">Edit</button></span>`,
	}));
	const areas = [
		{ id: "ops", label: "Operations", total: "R$ 10" },
		{ id: "it", label: "IT", total: "R$ 5" },
	];

	it("draws the snippet, keeps the label as name and type-ahead text", async () => {
		const { container } = render(TreeView, { nodes: areas, "aria-label": "Spend", item } as never);
		const row = at(container, "ops");
		expect(row.textContent).toContain("R$ 10");
		expect(row.getAttribute("aria-label")).toBe("Operations");
		await press(row, "i");
		expect(focused()).toBe("it");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a control inside a row does not select the row", async () => {
		let picked = 0;
		const { container } = render(TreeView, {
			nodes: areas,
			"aria-label": "Spend",
			item,
			onselect: () => picked++,
		} as never);
		await click(container.querySelector("button")!);
		expect(picked).toBe(0);
	});
});
