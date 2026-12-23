import { describe, expect, it } from "bun:test";
import { stubPopoverApi } from "../../../../tests/_helpers/dom-layer/popover.ts";
import {
	byRole,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import Harness from "./MenuHostScroll.test.svelte";

stubPopoverApi();
const menus = () => document.querySelectorAll('[role="menu"][data-state="open"]').length;
/** Opens the menu from its button, then scrolls the pane named `pane`. */
async function scrolled(pane: string) {
	const { container } = render(Harness);
	await click(byRole(container, "button", { name: "More" }));
	await until(() => menus() === 1 || null);
	container.querySelector(`[data-testid="${pane}"]`)?.dispatchEvent(new Event("scroll"));
	await new Promise((r) => requestAnimationFrame(r));
	return menus();
}

describe("a MenuHost menu and what scrolls (#2681)", () => {
	it("stays open when an unrelated pane scrolls", async () => {
		expect(await scrolled("log")).toBe(1);
	});

	it("closes when the pane that holds its button scrolls", async () => {
		expect(await scrolled("list")).toBe(0);
	});
});
