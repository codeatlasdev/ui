import { afterEach, describe, expect, it } from "vitest";
import { cdp, userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import type { CanvasDoc } from "../core/types.js";
import { pageTheme } from "../theme.js";
import Harness from "./Whiteboard.test.svelte";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const frames = async (n = 3) => {
	for (let i = 0; i < n; i++) await frame();
};
const state = (c: Element) => c.querySelector("[data-testid=state]")?.textContent ?? "";
const found = <T extends Element>(el: T | null | undefined, what: string): T => {
	expect(el, what).toBeTruthy();
	return el as T;
};
const q = <T extends HTMLElement = HTMLElement>(c: Element, sel: string) =>
	found(c.querySelector<T>(sel), sel);
const button = (c: Element, name: string) => q(c, `button[aria-label="${name}"]`);
const nodeEl = (c: Element, id: string) =>
	c.querySelector<HTMLElement>(`[data-ca-canvas-node="${id}"]`);
const key = async (el: Element, k: string, init: KeyboardEventInit = {}) => {
	el.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })
	);
	await frames(2);
};

/** The colour the Canvas2D layer painted at a point of the viewport (CSS px), as #rrggbb, or "none" when transparent. */
function pixel(c: Element, x: number, y: number): string {
	const canvas = q<HTMLCanvasElement>(c, ".ca-canvas__shapes");
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("no 2d context");
	const dpr = canvas.width / canvas.getBoundingClientRect().width;
	const [r, g, b, a] = ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data;
	return a === 0 ? "none" : `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
const settle = async (c: Element) => {
	await frames(4);
	return Number(q(c, ".ca-canvas__shapes").dataset.painted);
};

/** Focuses an item (arrows put focus on items the layer draws) and selects it with Space. */
async function select(c: Element, id: string) {
	const root = q(c, "[data-ca-canvas]");
	const here = c.querySelector<HTMLElement>("[data-ca-canvas-node][tabindex='0']");
	here?.focus();
	for (let i = 0; i < 10 && document.activeElement?.getAttribute("data-ca-canvas-node") !== id; i++)
		await key((document.activeElement as Element) ?? root, "ArrowRight");
	await key(document.activeElement as Element, " ");
}

const sticky = (id: string, x: number, y: number, color?: string) => ({
	id,
	type: "sticky",
	x,
	y,
	width: 160,
	height: 160,
	...(color ? { color } : {}),
	data: { text: "" },
});
// The first item in reading order is the tab stop, so it is always a DOM node: `tab` takes that place and the rest are drawn on the layer.
const tab = { id: "tab", type: "rect", x: 0, y: 0, width: 24, height: 24 };
const doc: CanvasDoc = {
	nodes: [
		tab,
		sticky("s1", 100, 100, "4"),
		{ id: "r1", type: "rect", x: 400, y: 100, width: 200, height: 120, data: { text: "" } },
	],
	edges: [],
};

describe("Whiteboard: the Canvas2D layer", () => {
	it("draws items on one <canvas> and gives only the selected or focused one a DOM node", async () => {
		const { container } = await render(Harness, { doc });
		await settle(container);
		const layer = q<HTMLCanvasElement>(container, ".ca-canvas__shapes");
		expect(pixel(container, 180, 180)).toBe(pageTheme().presets[3]);
		expect(layer.dataset.drawn).toBe("2"); // the sticky and the rectangle
		expect(container.querySelectorAll("[data-ca-canvas-node]").length).toBe(1); // the tab stop only
		// Selecting an item makes it a DOM node and the layer stops drawing it: never both.
		await select(container, "s1");
		await settle(container);
		expect(pixel(container, 180, 180)).toBe("none");
		expect(container.querySelector("[data-ca-canvas-node=s1] svg rect")).not.toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a thousand items cost a thousand shapes on the canvas and a handful of DOM nodes", async () => {
		const many: CanvasDoc = {
			nodes: Array.from({ length: 1000 }, (_, i) => ({
				id: `n${i}`,
				type: "rect",
				x: (i % 40) * 30,
				y: Math.floor(i / 40) * 30,
				width: 24,
				height: 24,
			})),
			edges: [],
		};
		const { container } = await render(Harness, { doc: many });
		await settle(container);
		expect(container.querySelectorAll("[data-ca-canvas-node]").length).toBeLessThanOrEqual(2);
		expect(pixel(container, 42, 12)).not.toBe("none"); // n1: n0 is the tab stop
		expect(Number(q(container, ".ca-canvas__shapes").dataset.drawn)).toBeGreaterThan(100);
	});

	it("pressing an item the layer draws selects it and a drag moves it", async () => {
		const { container } = await render(Harness, { doc });
		await settle(container);
		const root = q(container, "[data-ca-canvas]");
		const r = root.getBoundingClientRect();
		const at = (x: number, y: number) => ({
			clientX: r.left + x,
			clientY: r.top + y,
			pointerId: 1,
			pointerType: "mouse",
			isPrimary: true,
			bubbles: true,
			cancelable: true,
		});
		root.dispatchEvent(new PointerEvent("pointerdown", at(180, 180)));
		await frames();
		expect(state(container).startsWith("s1|")).toBe(true);
		for (const d of [10, 30, 60])
			root.dispatchEvent(new PointerEvent("pointermove", at(180 + d, 180 + d / 2)));
		root.dispatchEvent(new PointerEvent("pointerup", at(240, 210)));
		await frames();
		expect(state(container)).toContain("s1:sticky@160,128"); // 130 snapped to the 8 grid
	});

	it("an item selected without focus (a marquee) is a DOM node too: the layer never draws it", async () => {
		const { container } = await render(Harness, { doc });
		await settle(container);
		const root = q(container, "[data-ca-canvas]");
		const r = root.getBoundingClientRect();
		const at = (x: number, y: number, shiftKey = true) => ({
			clientX: r.left + x,
			clientY: r.top + y,
			pointerId: 4,
			pointerType: "mouse",
			isPrimary: true,
			shiftKey,
			bubbles: true,
			cancelable: true,
		});
		root.dispatchEvent(new PointerEvent("pointerdown", at(380, 80)));
		for (const [x, y] of [
			[450, 140],
			[640, 240],
		])
			root.dispatchEvent(new PointerEvent("pointermove", at(x, y)));
		root.dispatchEvent(new PointerEvent("pointerup", at(640, 240)));
		await settle(container);
		expect(state(container).startsWith("r1|")).toBe(true);
		expect(container.querySelector("[data-ca-canvas-node=r1] svg rect")).not.toBeNull();
		expect(q(container, ".ca-canvas__shapes").dataset.drawn).toBe("1"); // the sticky only
		expect(pixel(container, 450, 100)).toBe("none");
	});

	it("keyboard: arrows reach an item the layer draws, Delete removes it, focus stays on the board", async () => {
		const { container } = await render(Harness, { doc });
		await settle(container);
		const first = found(
			container.querySelector<HTMLElement>("[data-ca-canvas-node][tabindex='0']"),
			"tab stop"
		);
		first.focus();
		await key(first, "ArrowRight");
		expect((document.activeElement as HTMLElement).dataset.caCanvasNode).toBe("s1");
		await key(document.activeElement as Element, "ArrowRight");
		const now = document.activeElement as HTMLElement;
		expect(now.dataset.caCanvasNode).toBe("r1");
		await key(now, "Delete");
		expect(state(container)).not.toContain("r1:");
		expect(document.activeElement).not.toBe(document.body);
	});

	it("an item named for assistive technology: its kind and its text", async () => {
		const withText: CanvasDoc = {
			nodes: [{ ...sticky("s1", 100, 100), data: { text: "Call Ana" } }],
			edges: [],
		};
		const { container } = await render(Harness, { doc: withText });
		expect(nodeEl(container, "s1")?.getAttribute("aria-label")).toContain("Sticky note: Call Ana");
	});
});

describe("Whiteboard: tools", () => {
	it("a tool button pressed from the keyboard adds the item at the centre of the view, selected, ready to type", async () => {
		const { container } = await render(Harness, { doc: { nodes: [], edges: [] } });
		await frames();
		button(container, "Sticky note").click(); // detail 0: no pointer to place it with
		await frames(4);
		expect(state(container)).toMatch(/^sticky-1\|sticky-1:sticky@/);
		const area = q<HTMLTextAreaElement>(container, "textarea");
		expect(document.activeElement).toBe(area);
		area.value = "Buy milk";
		await key(area, "Enter", { ctrlKey: true });
		expect(state(container)).toContain('"Buy milk"');
		expect(document.activeElement).toBe(nodeEl(container, "sticky-1"));
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("Escape leaves the text as it was", async () => {
		const { container } = await render(Harness, { doc: { nodes: [], edges: [] } });
		button(container, "Sticky note").click();
		await frames(4);
		const area = q<HTMLTextAreaElement>(container, "textarea");
		area.value = "never saved";
		await key(area, "Escape");
		expect(state(container)).not.toContain("never saved");
	});

	it("with a shape tool armed, a press on the board places it under the pointer", async () => {
		const { container } = await render(Harness, { doc: { nodes: [], edges: [] } });
		const rect = button(container, "Rectangle");
		await userEvent.click(rect);
		expect(rect.getAttribute("aria-pressed")).toBe("true");
		const root = q(container, "[data-ca-canvas]");
		const r = root.getBoundingClientRect();
		root.dispatchEvent(
			new PointerEvent("pointerdown", {
				clientX: r.left + 300,
				clientY: r.top + 200,
				pointerId: 1,
				pointerType: "mouse",
				isPrimary: true,
				bubbles: true,
				cancelable: true,
			})
		);
		await frames(4);
		// Centred on the pointer: 200 x 120 around (300, 200).
		expect(state(container)).toContain("rect-1:rect@200,140,200x120");
		expect(button(container, "Select").getAttribute("aria-pressed")).toBe("true");
	});

	it("the pen draws a stroke from pointer moves: a node whose box contains the stroke", async () => {
		// The first item in reading order is the tab stop and stays a DOM node: the stroke is the second.
		const { container } = await render(Harness, {
			doc: {
				nodes: [{ id: "tab", type: "rect", x: -500, y: -500, width: 24, height: 24 }],
				edges: [],
			},
		});
		await userEvent.click(button(container, "Pen"));
		const root = q(container, "[data-ca-canvas]");
		const r = root.getBoundingClientRect();
		const ev = (type: string, x: number, y: number) =>
			(type === "pointerdown" ? root : window).dispatchEvent(
				new PointerEvent(type, {
					clientX: r.left + x,
					clientY: r.top + y,
					pointerId: 2,
					pointerType: "mouse",
					isPrimary: true,
					bubbles: true,
					cancelable: true,
				})
			);
		ev("pointerdown", 100, 100);
		for (let i = 1; i <= 20; i++) ev("pointermove", 100 + i * 8, 100 + Math.sin(i / 3) * 30);
		ev("pointerup", 260, 100);
		await frames(4);
		const m = state(container).match(/pen-1:pen@(-?\d+),(-?\d+),(\d+)x(\d+)/);
		expect(m).not.toBeNull();
		const [x, y, w, h] = (m as RegExpMatchArray).slice(1).map(Number);
		expect(x).toBeLessThanOrEqual(100);
		expect(x + w).toBeGreaterThanOrEqual(260);
		expect(y).toBeLessThan(100);
		expect(y + h).toBeGreaterThan(100);
		// And it is on the layer, not a DOM node.
		await settle(container);
		const column = Array.from({ length: 13 }, (_, i) => pixel(container, 180, 88 + i));
		expect(column, `drawn ${q(container, ".ca-canvas__shapes").dataset.drawn}`).not.toEqual(
			column.map(() => "none")
		);
	});

	it("a colour swatch recolours the selection", async () => {
		const { container } = await render(Harness, { doc });
		await select(container, "s1");
		button(container, "Purple").click();
		await frames();
		expect(state(container)).toContain("s1:sticky@100,100,160x160#6");
		// The selected item is a DOM node drawn with the same operations as the layer: its fill is the new colour.
		expect(q(container, "[data-ca-canvas-node=s1] svg rect").getAttribute("fill")).toBe(
			pageTheme().presets[5]
		);
	});

	it("larger and smaller resize the selection on the grid, the way a person without a pointer does", async () => {
		const { container } = await render(Harness, { doc });
		await select(container, "s1");
		button(container, "Larger").click();
		await frames();
		expect(state(container)).toContain("s1:sticky@100,100,200x200");
		button(container, "Smaller").click();
		await frames();
		expect(state(container)).toContain("s1:sticky@100,100,160x160");
	});

	it("tool keys: R adds a rectangle, H arms the hand, never while typing in a field", async () => {
		const { container } = await render(Harness, { doc: { nodes: [], edges: [] } });
		const root = q(container, "[data-ca-canvas]");
		root.focus();
		await key(root, "h");
		expect(button(container, "Move the board").getAttribute("aria-pressed")).toBe("true");
		await key(root, "r");
		expect(state(container)).toContain("rect-1:rect@");
		const input = document.createElement("input");
		root.append(input);
		await key(input, "s");
		expect(state(container)).not.toContain("sticky-1");
	});

	it("read-only: no item tools, no edits, still pans", async () => {
		const { container } = await render(Harness, { doc, readonly: true });
		expect(container.querySelector('button[aria-label="Sticky note"]')).toBeNull();
		const first = found(
			container.querySelector<HTMLElement>("[data-ca-canvas-node][tabindex='0']"),
			"tab stop"
		);
		first.focus();
		await key(first, "Delete");
		expect(state(container)).toContain("s1:");
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("Whiteboard: forced colors", () => {
	const forced = (on: boolean) =>
		cdp().send("Emulation.setEmulatedMedia", {
			features: on ? [{ name: "forced-colors", value: "active" }] : [],
		});
	afterEach(() => forced(false));
	/** A system colour as the browser resolves it in the current mode, as #rrggbb. */
	const system = (name: string) => {
		const p = document.createElement("div");
		p.style.cssText = `color:${name}`;
		document.body.append(p);
		const [r, g, b] = (getComputedStyle(p).color.match(/\d+/g) ?? []).map(Number);
		p.remove();
		return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
	};

	it("the layer repaints in system colours: the outline of a shape is CanvasText", async () => {
		await forced(true);
		const { container } = await render(Harness, { doc });
		await frames(6);
		expect(matchMedia("(forced-colors: active)").matches).toBe(true);
		// The top edge of the rectangle (y = 100): its 2px border, centred on the edge, is CanvasText.
		await expect.poll(() => pixel(container, 450, 100)).toBe(system("CanvasText"));
		// A preset colour is not the theme's green any more: forced colors has one mark colour, Highlight.
		await expect.poll(() => pixel(container, 180, 180)).toBe(system("Highlight"));
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});
