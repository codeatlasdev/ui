import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import { VIEWPORTS } from "../../../../tests/viewports";
import Harness from "./TableCardCells.test.svelte";

const cells = () => [...document.querySelectorAll<HTMLElement>("tbody tr > td")];
const box = (el: Element) => el.getBoundingClientRect();

describe("SimpleTable cards: cell kinds (#1341)", () => {
	it("a multi-value cell takes the card width under its caption, chips flowing", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness);
		const [, events] = cells();
		const card = box(events.closest("tr") as Element);
		const chips = box(events.querySelector(".chips") as Element);
		const label = getComputedStyle(events, "::before");
		expect(label.content).toBe('"Events"');
		// Full width: no caption track beside the chips leaves more than 40% of the card empty.
		expect(chips.width).toBeGreaterThan(card.width * 0.8);
		// Several chips per line, not one per line.
		const tops = new Set(
			[...events.querySelectorAll(".ca-chip")].map((c) => Math.round(box(c).top))
		);
		expect(tops.size).toBeLessThan(4);
		// The caption sits above the value, not beside it.
		const caption = Math.round(
			box(events).top + Number.parseFloat(getComputedStyle(events).paddingTop)
		);
		expect(Math.round(chips.top)).toBeGreaterThan(caption);
	});

	it("the actions cell joins the card header, without a caption row", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		const screen = await render(Harness);
		const [head, , , actions] = cells();
		await expect.poll(() => actions.dataset.cell).toBe("actions");
		expect(actions.hasAttribute("data-label")).toBe(false);
		expect(getComputedStyle(actions, "::before").content).toBe("none");
		// Same row as the identifying cell, to its right.
		expect(Math.abs(box(actions).top - box(head).top)).toBeLessThan(4);
		expect(box(actions).left).toBeGreaterThanOrEqual(box(head).right - 1);
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("keeps the 1.x wrapper class ca-table-wrap--cards in both root modes (#1311)", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		for (const scroll of ["x", "none"] as const) {
			const screen = await render(Harness, { scroll });
			const root = screen.container.querySelector(".ca-table-root") as Element;
			expect(root.classList.contains("ca-table-wrap--cards"), scroll).toBe(true);
			screen.unmount();
		}
	});

	it("hover-only row actions are always visible on a card (touch has no hover)", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { hoverActions: true });
		const actions = document.querySelector(".ca-row-actions") as HTMLElement;
		expect(getComputedStyle(actions).opacity).toBe("1");
	});

	it("a leading selection cell sits in the card header, before the identity", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { check: true });
		const [checkCell, identity] = cells();
		const box1 = box(checkCell.querySelector(".ca-checkbox") as Element);
		// The identity's text, not its cell (which spans the header row).
		const range = document.createRange();
		range.selectNodeContents(identity);
		const box2 = range.getBoundingClientRect();
		// Same line: the checkbox is beside the name, not a header row of its own.
		expect(Math.abs(box1.top + box1.height / 2 - (box2.top + box2.height / 2))).toBeLessThan(12);
		expect(box1.right).toBeLessThanOrEqual(box2.left);
		expect(getComputedStyle(identity, "::before").display).toBe("none");
	});

	it("without an actions column the selection cell and the identity still share the header line", async () => {
		await page.viewport(...VIEWPORTS.mobile);
		await render(Harness, { check: true, actions: false });
		const [checkCell, identity, next] = cells();
		const cb = box(checkCell.querySelector(".ca-checkbox") as Element);
		const range = document.createRange();
		range.selectNodeContents(identity);
		const name = range.getBoundingClientRect();
		expect(Math.abs(cb.top + cb.height / 2 - (name.top + name.height / 2))).toBeLessThan(12);
		expect(cb.right).toBeLessThanOrEqual(name.left);
		// The name lines up with the values under it, not with the card edge.
		expect(
			Math.abs(name.left - box(next).left - Number.parseFloat(getComputedStyle(next).paddingLeft))
		).toBeGreaterThan(-1);
		expect(box(identity).left).toBeGreaterThan(box(checkCell).left);
	});
});
