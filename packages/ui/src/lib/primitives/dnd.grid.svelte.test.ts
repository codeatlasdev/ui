import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import Harness from "./dnd.grid.test.svelte";
import type { DndDropEvent } from "./dnd.js";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const key = (el: HTMLElement, k: string) => {
	el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
	return frame();
};
const live = () =>
	Array.from(document.querySelectorAll("[data-ca-announcer]"))
		.map((el) => el.textContent)
		.join("|");

describe("dnd zones in a grid", () => {
	it("a keyboard lift starts on startZone and arrows follow navigate", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops } });
		const chip = screen.container.querySelector(".chip") as HTMLElement;
		chip.focus();
		await key(chip, " ");
		await expect.poll(() => live()).toContain("Review over Day 4.");
		await key(chip, "ArrowUp");
		await expect.poll(() => live()).toContain("Review over Day 1.");
		await key(chip, "ArrowRight");
		await key(chip, "ArrowRight");
		await key(chip, "ArrowUp"); // above the first row: navigate says stay
		await expect.poll(() => live()).toContain("Review over Day 3.");
		await key(chip, "Enter");
		expect(drops).toHaveLength(1);
		expect(drops[0]).toMatchObject({ id: "ev", to: { container: "d3" } });
		expect(await checkA11y(screen.container)).toHaveNoViolations();
	});

	it("Escape returns the lift without a drop", async () => {
		const drops: DndDropEvent[] = [];
		const screen = await render(Harness, { props: { drops } });
		const chip = screen.container.querySelector(".chip") as HTMLElement;
		chip.focus();
		await key(chip, " ");
		await key(chip, "ArrowDown");
		await key(chip, "Escape");
		expect(drops).toHaveLength(0);
	});
});
