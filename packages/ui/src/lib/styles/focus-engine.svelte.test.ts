import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import Harness from "./FocusEngine.test.svelte";

// The focus engine: one ring, drawn the way the control is shaped.
// A control with a visible border turns that border into the ring's inner edge (one edge, no gap); a filled one
// keeps the gap ring; a panel or region focused by script draws no ring; a ring never reshapes what it surrounds.

const el = (id: string) => document.getElementById(id) as HTMLElement;
const ring = (id: string) => getComputedStyle(el(id));

/** Keyboard modality, then focus: what a key press or a layer moving focus after one produces. */
async function keyFocus(id: string) {
	await userEvent.keyboard("{Shift>}{/Shift}");
	el(id).focus();
	expect(el(id).matches(":focus-visible")).toBe(true);
}

describe("focus engine", () => {
	it("a filled button keeps the gap ring", async () => {
		await render(Harness);
		await keyFocus("filled");
		expect(ring("filled").outlineStyle).toBe("solid");
		expect(ring("filled").outlineOffset).toBe("2px");
	});

	for (const id of ["outlined", "icon-outlined", "card"]) {
		it(`${id}: the border is the ring's inner edge, no second edge`, async () => {
			await render(Harness);
			await keyFocus(id);
			const cs = ring(id);
			expect(cs.outlineStyle).toBe("solid");
			expect(cs.outlineOffset).toBe("0px");
			// The border eases to the ring colour (the card animates its border on hover and focus alike).
			await expect.poll(() => ring(id).borderTopColor).toBe(cs.outlineColor);
		});
	}

	it("a dialog panel or a region focused by script draws no ring", async () => {
		await render(Harness);
		await keyFocus("panel");
		expect(ring("panel").outlineStyle).toBe("none");
		await keyFocus("region");
		expect(ring("region").outlineStyle).toBe("none");
	});

	it("a list that keeps focus and moves aria-activedescendant keeps its ring (it is the Tab stop)", async () => {
		await render(Harness);
		await keyFocus("choices");
		expect(ring("choices").outlineStyle).toBe("solid");
	});

	it("a heading or a plain surface focused by script draws no ring", async () => {
		await render(Harness);
		await keyFocus("heading");
		expect(ring("heading").outlineStyle).toBe("none");
		await keyFocus("surface");
		expect(ring("surface").outlineStyle).toBe("none");
	});

	it("a roving item with any role keeps its ring (a canvas node is a group)", async () => {
		await render(Harness);
		await keyFocus("node");
		expect(ring("node").outlineStyle).toBe("solid");
	});

	it("a roving item focused by script keeps its ring", async () => {
		await render(Harness);
		await keyFocus("option");
		expect(ring("option").outlineStyle).toBe("solid");
	});

	it("an element without corners of its own gets a soft ring, a link included", async () => {
		await render(Harness);
		await keyFocus("cell");
		expect(Number.parseFloat(ring("cell").borderTopLeftRadius)).toBeGreaterThan(0);
		await keyFocus("link");
		expect(ring("link").outlineStyle).toBe("solid");
	});
});

// The real composites, reached from the keyboard: each shows where focus is (WCAG 2.4.7).
describe("focus engine: composites by keyboard", () => {
	it("ChoiceList: the focused list draws the ring", async () => {
		const { render: r } = await import("vitest-browser-svelte");
		const { default: Composites } = await import("./FocusComposites.test.svelte");
		await r(Composites, { kind: "choices" });
		await userEvent.keyboard("{Tab}");
		const list = document.activeElement as HTMLElement;
		expect(list.getAttribute("role")).toBe("listbox");
		await userEvent.keyboard("{ArrowDown}");
		expect(getComputedStyle(list).outlineStyle).toBe("solid");
	});

	it("TreeView: the focused row draws the ring after an arrow key", async () => {
		const { render: r } = await import("vitest-browser-svelte");
		const { default: Composites } = await import("./FocusComposites.test.svelte");
		await r(Composites, { kind: "tree" });
		await userEvent.keyboard("{Tab}");
		await userEvent.keyboard("{ArrowDown}");
		const item = document.activeElement as HTMLElement;
		expect(item.getAttribute("role")).toBe("treeitem");
		const row = (item.querySelector(".ca-tree__row") ?? item) as HTMLElement;
		expect(getComputedStyle(row).outlineStyle).toBe("solid");
	});
});
