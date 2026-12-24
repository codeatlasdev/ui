import { afterAll, describe, expect, it } from "bun:test";
import { createRawSnippet, tick } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import FloatingWindow from "./FloatingWindow.svelte";

const view = (
	window as unknown as { happyDOM: { setViewport(v: { width: number; height: number }): void } }
).happyDOM;
const resize = (width: number, height: number) => {
	view.setViewport({ width, height });
	window.dispatchEvent(new Event("resize"));
};
afterAll(() => resize(1280, 720));
const children = createRawSnippet(() => ({ render: () => '<input aria-label="Ask">' }));
const reserved = () => document.documentElement.style.getPropertyValue("--ca-dock-right");

describe("FloatingWindow dock and sheet (#2471)", () => {
	it("reserves page space when docked and releases it on close", async () => {
		resize(1280, 720);
		render(FloatingWindow, { title: "Assistant", dock: "push", children });
		await tick();
		await click(byRole(document.body, "button", { name: "Dock to the side" }));
		expect(reserved()).toBe("380px");
		await click(byRole(document.body, "button", { name: "Close", exact: true }));
		expect(reserved()).toBe("");
	});

	it("floats when too little page would be left", async () => {
		resize(800, 600);
		render(FloatingWindow, { title: "Assistant", dock: "push", docked: "right", children });
		await tick();
		expect(reserved()).toBe("");
	});

	it("is a modal sheet on a phone", async () => {
		resize(390, 844);
		render(FloatingWindow, { title: "Assistant", phone: "sheet", children });
		await tick();
		const dialog = document.querySelector("dialog") as HTMLDialogElement;
		expect(dialog.dataset.mode).toBe("sheet");
		expect(await checkA11y(document.body)).toHaveNoViolations();
		await click(byRole(document.body, "button", { name: "Close", exact: true }));
		expect(document.querySelector("dialog")).toBeNull();
	});
});
