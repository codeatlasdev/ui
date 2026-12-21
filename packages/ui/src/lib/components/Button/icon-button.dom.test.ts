import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { byRole, checkA11y, render } from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { applySheet } from "../../../../tests/_helpers/dom-layer/sheet.ts";
import Harness from "./RoundIconButton.test.svelte";

const SELECTED = "rgb(1, 2, 3)";
const cleanups: (() => void)[] = [];
beforeAll(() => {
	for (const sheet of ["../../styles/tokens.css", "./icon-button.css"])
		cleanups.push(applySheet(new URL(sheet, import.meta.url)));
	// happy-dom cannot parse the theme's oklch() fills: a value it reads stands in for the token.
	document.documentElement.style.setProperty("--ca-action-selected", SELECTED);
});
afterAll(() => {
	for (const c of cleanups) c();
	document.documentElement.style.removeProperty("--ca-action-selected");
});

const style = (root: HTMLElement, name: string) =>
	getComputedStyle(byRole(root, "button", { name }));
const token = (name: string) =>
	getComputedStyle(document.documentElement).getPropertyValue(name).trim();

describe("IconButton shape (#1830)", () => {
	it("round is a circle; square keeps the control radius", async () => {
		const { container } = render(Harness);
		expect(style(container, "Filters").borderTopLeftRadius).toBe(token("--ca-radius-pill"));
		expect(style(container, "Search").borderTopLeftRadius).not.toBe(token("--ca-radius-pill"));
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a round ghost keeps its fill while what it opens is open", () => {
		const closed = render(Harness, { open: false });
		expect(style(closed.container, "Filters").backgroundColor).toBe("transparent");
		closed.unmount();
		const { container } = render(Harness, { open: true });
		expect(style(container, "Filters").backgroundColor).toBe(SELECTED);
		expect(style(container, "Search").backgroundColor).toBe("transparent");
	});
});
