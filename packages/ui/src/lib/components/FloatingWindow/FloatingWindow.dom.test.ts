import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import { createRawSnippet, tick } from "svelte";
import {
	byRole,
	checkA11y,
	click,
	press,
	render,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import FloatingWindow from "./FloatingWindow.svelte";
import { clampRect, defaultRect } from "./rect.js";

// #2337: a non-modal window that moves, resizes, docks and expands.
const view = (
	window as unknown as { happyDOM: { setViewport(v: { width: number; height: number }): void } }
).happyDOM;
const resize = (width: number, height: number) => {
	view.setViewport({ width, height });
	window.dispatchEvent(new Event("resize"));
};
beforeAll(() => resize(1280, 720));
afterAll(() => resize(1280, 720));

/** Whether focus moved to a control outside the window stays there. */
function escapes() {
	const outside = document.body.appendChild(document.createElement("button"));
	outside.focus();
	const stayed = document.activeElement === outside;
	outside.remove();
	return stayed;
}

const children = createRawSnippet(() => ({ render: () => '<input aria-label="Ask">' }));

async function open(extra: Record<string, unknown> = {}) {
	const onrectchange = mock();
	const rect = { x: 100, y: 100, width: 400, height: 300 };
	const win = render(FloatingWindow, {
		title: "Assistant",
		rect,
		onrectchange,
		children,
		...extra,
	});
	await tick();
	const root = document.querySelector("dialog") as HTMLElement;
	const button = (name: string) => byRole(document.body, "button", { name, exact: true });
	const last = () => onrectchange.mock.calls.at(-1) as unknown[];
	return { win, root, button, onrectchange, last };
}

describe("rect helpers", () => {
	const vp = { width: 800, height: 600 };
	it("keeps a rect inside the viewport, shrinking what does not fit", () => {
		expect(clampRect({ x: 700, y: -20, width: 400, height: 900 }, vp)).toEqual({
			x: 400,
			y: 0,
			width: 400,
			height: 600,
		});
	});
	it("defaults to the bottom-right corner", () => {
		expect(defaultRect(vp)).toEqual({ x: 404, y: 64, width: 380, height: 520 });
	});
});

describe("FloatingWindow", () => {
	it("is a complementary landmark that leaves the page alone", async () => {
		const { root } = await open();
		byRole(document.body, "complementary", { name: "Assistant" });
		expect(escapes()).toBe(true);
		expect(await checkA11y(root)).toHaveNoViolations();
	});

	it("moves with Alt+arrows and resizes with Alt+Shift+arrows by 16px", async () => {
		const { button, last } = await open();
		await press(button("Minimize"), "ArrowRight", { altKey: true });
		expect(last()).toEqual([{ x: 116, y: 100, width: 400, height: 300 }, true]);
		await press(button("Minimize"), "ArrowDown", { altKey: true, shiftKey: true });
		expect(last()).toEqual([{ x: 116, y: 100, width: 400, height: 316 }, true]);
	});

	it("leaves Alt+arrows to a text field", async () => {
		const { onrectchange } = await open();
		await press(byRole(document.body, "textbox"), "ArrowLeft", { altKey: true });
		expect(onrectchange).not.toHaveBeenCalled();
	});

	it("previews a dock while dragged to an edge and applies it on release", async () => {
		const { root, last } = await open();
		const header = root.querySelector(".ca-floating__header") as HTMLElement;
		const fire = async (type: string, x: number, y: number) => {
			header.dispatchEvent(
				new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y })
			);
			await tick();
		};
		await fire("pointerdown", 200, 110);
		await fire("pointermove", 300, 160);
		expect(last()).toEqual([{ x: 200, y: 150, width: 400, height: 300 }, false]);
		expect(document.querySelector(".ca-floating__preview")).toBeNull();
		await fire("pointermove", 1278, 4);
		expect(document.querySelector(".ca-floating__preview")).not.toBeNull();
		await fire("pointerup", 1278, 4);
		expect(last()).toEqual([{ x: 640, y: 0, width: 640, height: 360 }, true]);
		expect(document.querySelector(".ca-floating__preview")).toBeNull();
	});

	it("resizes from a corner and stops at the minimum", async () => {
		const { root, last } = await open();
		const corner = root.querySelector('[data-edge="se"]') as HTMLElement;
		for (const [type, x] of [
			["pointerdown", 500],
			["pointermove", 0],
			["pointerup", 0],
		] as const)
			corner.dispatchEvent(
				new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: 400 })
			);
		await tick();
		expect(last()).toEqual([{ x: 100, y: 100, width: 280, height: 300 }, true]);
	});

	it("traps focus only while expanded, and Escape brings the window back", async () => {
		const { root, button } = await open();
		await click(button("Expand"));
		expect(escapes()).toBe(false);
		byRole(document.body, "dialog", { name: "Assistant" });
		expect(await checkA11y(root)).toHaveNoViolations();
		await press(root, "Escape");
		expect(escapes()).toBe(true);
		byRole(document.body, "complementary", { name: "Assistant" });
	});

	it("minimizes keeping its content, and closes", async () => {
		const { root, button } = await open();
		await click(button("Minimize"));
		expect(root.dataset.mode).toBe("minimized");
		expect(root.querySelector("input")).not.toBeNull();
		expect(await checkA11y(root)).toHaveNoViolations();
		await click(button("Restore"));
		expect(root.dataset.mode).toBe("window");
		await click(button("Close"));
		expect(document.querySelector("dialog")).toBeNull();
	});

	it("stays inside the viewport when it shrinks", async () => {
		const { last } = await open({ rect: { x: 800, y: 300, width: 400, height: 300 } });
		resize(600, 500);
		await tick();
		expect(last()).toEqual([{ x: 200, y: 200, width: 400, height: 300 }, true]);
		resize(1280, 720);
	});
});
