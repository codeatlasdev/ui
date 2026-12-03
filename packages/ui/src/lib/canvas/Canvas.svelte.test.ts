import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../tests/a11y";
import Harness from "./Canvas.test.svelte";
import type { CanvasDoc } from "./core/types.js";

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const key = async (el: Element, k: string, init: KeyboardEventInit = {}) => {
	el.dispatchEvent(
		new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })
	);
	await frame();
	await frame();
};
const live = () =>
	Array.from(document.querySelectorAll("[data-ca-announcer]"))
		.map((el) => el.textContent)
		.join("|");
const state = (c: Element) => c.querySelector("[data-testid=state]")?.textContent ?? "";
const found = <T extends Element>(el: T | null | undefined, what: string): T => {
	expect(el, what).toBeTruthy();
	return el as T;
};
const nodeEl = (c: Element, id: string) =>
	found(c.querySelector<HTMLElement>(`[data-ca-canvas-node="${id}"]`), `node ${id}`);
const q = (c: Element, sel: string) => found(c.querySelector<HTMLElement>(sel), sel);
const zoomOf = (c: Element) => Number(state(c).split("|")[3].split(",")[2]);

const doc: CanvasDoc = {
	nodes: [
		{ id: "a", x: 40, y: 40, width: 160, height: 60, data: { title: "Alpha" } },
		{ id: "b", x: 300, y: 40, width: 160, height: 60, data: { title: "Beta" } },
		{ id: "c", x: 300, y: 200, width: 160, height: 60, data: { title: "Gamma" } },
	],
	edges: [{ id: "e1", fromNode: "a", fromPort: "out", toNode: "b", toPort: "in" }],
};

describe("Canvas keyboard", () => {
	it("has one tab stop among the nodes", async () => {
		const { container } = await render(Harness, { doc });
		const stops = Array.from(container.querySelectorAll("[data-ca-canvas-node]")).filter(
			(n) => (n as HTMLElement).tabIndex === 0
		);
		expect(stops.length).toBe(1);
		expect((stops[0] as HTMLElement).dataset.caCanvasNode).toBe("a");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("arrow keys move focus to the nearest node that way and announce it", async () => {
		const { container } = await render(Harness, { doc });
		const a = nodeEl(container, "a");
		a.focus();
		await key(a, "ArrowRight");
		expect(document.activeElement).toBe(nodeEl(container, "b"));
		expect(live()).toContain("Beta, 2 of 3");
		await key(document.activeElement as Element, "ArrowDown");
		expect(document.activeElement).toBe(nodeEl(container, "c"));
		expect(nodeEl(container, "c").tabIndex).toBe(0);
		expect(nodeEl(container, "a").tabIndex).toBe(-1);
	});

	it("a node reached by Tab and arrow keys draws the focus ring (WCAG 2.4.7)", async () => {
		const { container } = await render(Harness, { doc });
		// Keyboard modality (a key press), then the tab stop takes focus as Tab would land on it.
		await userEvent.keyboard("{Shift}");
		nodeEl(container, "a").focus();
		expect(getComputedStyle(nodeEl(container, "a")).outlineStyle).not.toBe("none");
		await userEvent.keyboard("{ArrowRight}");
		const b = nodeEl(container, "b");
		expect(document.activeElement).toBe(b);
		expect(b.matches(":focus-visible")).toBe(true);
		expect(getComputedStyle(b).outlineStyle).not.toBe("none");
	});

	it("Space selects the focused node and names it as selected", async () => {
		const { container } = await render(Harness, { doc });
		const a = nodeEl(container, "a");
		a.focus();
		await key(a, " ");
		expect(state(container).startsWith("a|")).toBe(true);
		expect(a.getAttribute("aria-label")).toContain("selected");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("Alt+arrows move the node by the grid and announce where it is", async () => {
		const { container } = await render(Harness, { doc });
		const a = nodeEl(container, "a");
		a.focus();
		await key(a, "ArrowRight", { altKey: true });
		expect(state(container)).toContain("a@48,40");
		await key(a, "ArrowDown", { altKey: true, shiftKey: true });
		expect(state(container)).toContain("a@48,120");
		expect(live()).toContain("Alpha moved to 48, 120");
	});

	it("Delete removes the node and its edges, focus goes to a neighbour", async () => {
		const { container } = await render(Harness, { doc });
		const b = nodeEl(container, "b");
		b.focus();
		await key(b, "Delete");
		await frame();
		expect(container.querySelector('[data-ca-canvas-node="b"]')).toBeNull();
		expect(state(container).split("|")[2]).toBe("0");
		expect(document.activeElement).not.toBe(document.body);
		expect((document.activeElement as HTMLElement).dataset.caCanvasNode).toBeTruthy();
		expect(live()).toContain("Beta removed");
	});

	it("deleting the last node leaves focus on the canvas, not the body", async () => {
		const { container } = await render(Harness, { doc: { nodes: [doc.nodes[0]], edges: [] } });
		const a = nodeEl(container, "a");
		a.focus();
		await key(a, "Delete");
		await frame();
		expect(document.activeElement).toBe(q(container, "[data-ca-canvas]"));
	});

	it("Control Z brings back a deleted node", async () => {
		const { container } = await render(Harness, { doc });
		const b = nodeEl(container, "b");
		b.focus();
		await key(b, "Delete");
		await key(q(container, "[data-ca-canvas]"), "z", { ctrlKey: true });
		expect(container.querySelector('[data-ca-canvas-node="b"]')).not.toBeNull();
		expect(live()).toContain("Undone");
	});

	it("keys typed in a field inside a node are not shortcuts", async () => {
		const { container } = await render(Harness, { doc });
		const input = document.createElement("input");
		nodeEl(container, "a").append(input);
		input.focus();
		await key(input, "Delete");
		expect(container.querySelector('[data-ca-canvas-node="a"]')).not.toBeNull();
		await key(input, "+");
		expect(zoomOf(container)).toBe(1);
	});

	it("C connects by keyboard: arrows choose, Enter makes the edge", async () => {
		const connects: { from: { node: string; port: string }; to: { node: string; port: string } }[] =
			[];
		const { container } = await render(Harness, { doc, connects });
		const a = nodeEl(container, "a");
		a.focus();
		await key(a, "c");
		expect(live()).toContain("Connecting from Alpha");
		expect(container.querySelector("[data-connect-target]")).not.toBeNull();
		await key(a, "ArrowRight");
		await key(a, "Enter");
		expect(connects.length).toBe(1);
		expect(connects[0].from).toEqual({ node: "a", port: "out" });
		expect(connects[0].to.port).toBe("in");
		expect(live()).toContain("Connected Alpha to");
	});

	it("Escape cancels a keyboard connection", async () => {
		const connects: { from: { node: string; port: string }; to: { node: string; port: string } }[] =
			[];
		const { container } = await render(Harness, { doc, connects });
		const a = nodeEl(container, "a");
		a.focus();
		await key(a, "c");
		await key(a, "Escape");
		await key(a, "Enter");
		expect(connects.length).toBe(0);
		expect(container.querySelector("[data-connect-target]")).toBeNull();
	});

	it("a read only canvas never moves, deletes or connects", async () => {
		const connects: { from: { node: string; port: string }; to: { node: string; port: string } }[] =
			[];
		const { container } = await render(Harness, { doc, readonly: true, connects });
		const a = nodeEl(container, "a");
		a.focus();
		await key(a, "ArrowRight", { altKey: true });
		await key(a, "Delete");
		await key(a, "c");
		expect(state(container)).toContain("a@40,40");
		expect(container.querySelector('[data-ca-canvas-node="a"]')).not.toBeNull();
		expect(connects.length).toBe(0);
		await key(a, "ArrowRight");
		expect(document.activeElement).toBe(nodeEl(container, "b"));
	});

	it("Enter opens the node", async () => {
		const opened: string[] = [];
		const { container } = await render(Harness, { doc, opened });
		const a = nodeEl(container, "a");
		a.focus();
		await key(a, "Enter");
		expect(opened).toEqual(["a"]);
	});
});

describe("Canvas camera", () => {
	it("buttons, keys and the wheel zoom by the same step", async () => {
		const { container } = await render(Harness, { doc });
		const root = q(container, "[data-ca-canvas]");
		const results: number[] = [];
		const button = Array.from(container.querySelectorAll("button")).find(
			(b) => b.getAttribute("aria-label") === "Zoom in"
		);
		found(button, "zoom in").click();
		await frame();
		results.push(zoomOf(container));
		await key(root, "-");
		await key(root, "-");
		await key(root, "0");
		root.dispatchEvent(
			new WheelEvent("wheel", {
				deltaY: -100,
				deltaMode: 0,
				bubbles: true,
				cancelable: true,
				clientX: 400,
				clientY: 250,
			})
		);
		await frame();
		results.push(zoomOf(container));
		await key(root, "0");
		await key(root, "+");
		results.push(zoomOf(container));
		expect(results[0]).toBeCloseTo(1.2, 3);
		expect(results[1]).toBeCloseTo(1.2, 3);
		expect(results[2]).toBeCloseTo(1.2, 3);
	});

	it("the zoom readout shows the percent", async () => {
		const { container } = await render(Harness, { doc });
		expect(q(container, ".ca-canvas__zoom").textContent).toBe("100%");
		await key(q(container, "[data-ca-canvas]"), "+");
		expect(q(container, ".ca-canvas__zoom").textContent).toBe("120%");
	});

	it("F fits every node in the viewport", async () => {
		const { container } = await render(Harness, { doc });
		await key(q(container, "[data-ca-canvas]"), "f");
		const nodes = Array.from(container.querySelectorAll("[data-ca-canvas-node]")).map((n) =>
			n.getBoundingClientRect()
		);
		const view = q(container, "[data-ca-canvas]").getBoundingClientRect();
		for (const r of nodes) {
			expect(r.left).toBeGreaterThanOrEqual(view.left);
			expect(r.right).toBeLessThanOrEqual(view.right);
			expect(r.top).toBeGreaterThanOrEqual(view.top);
			expect(r.bottom).toBeLessThanOrEqual(view.bottom);
		}
	});

	it("ctrl+wheel pinches smoothly, a trackpad scroll pans", async () => {
		const { container } = await render(Harness, { doc });
		const root = q(container, "[data-ca-canvas]");
		root.dispatchEvent(
			new WheelEvent("wheel", {
				deltaY: -10,
				ctrlKey: true,
				bubbles: true,
				cancelable: true,
				clientX: 100,
				clientY: 100,
			})
		);
		await frame();
		expect(zoomOf(container)).toBeCloseTo(Math.exp(0.1), 3);
		const before = state(container).split("|")[3];
		root.dispatchEvent(new WheelEvent("wheel", { deltaY: 12.5, bubbles: true, cancelable: true }));
		await frame();
		expect(state(container).split("|")[3]).not.toBe(before);
	});

	it("a fixed stage cannot be panned out of view", async () => {
		const { container } = await render(Harness, {
			doc,
			stage: { x: 0, y: 0, width: 2000, height: 1000 },
		});
		const root = q(container, "[data-ca-canvas]");
		for (let i = 0; i < 5; i++) {
			root.dispatchEvent(
				new WheelEvent("wheel", { deltaY: -400, deltaX: 3, bubbles: true, cancelable: true })
			);
			await frame();
		}
		const [x, y] = state(container).split("|")[3].split(",").map(Number);
		expect(x).toBeLessThanOrEqual(0);
		expect(x).toBeGreaterThanOrEqual(800 - 2000);
		expect(y).toBeLessThanOrEqual(0);
		expect(y).toBeGreaterThanOrEqual(500 - 1000);
	});
});

describe("Canvas rendering", () => {
	function bigDoc(n: number): CanvasDoc {
		return {
			nodes: Array.from({ length: n }, (_, i) => ({
				id: `n${i}`,
				x: (i % 50) * 400,
				y: Math.floor(i / 50) * 200,
				width: 160,
				height: 60,
			})),
			edges: Array.from({ length: n - 1 }, (_, i) => ({
				id: `e${i}`,
				fromNode: `n${i}`,
				fromPort: "out",
				toNode: `n${i + 1}`,
				toPort: "in",
			})),
		};
	}

	it("renders only the nodes near the viewport, plus the focused one", async () => {
		const { container } = await render(Harness, { doc: bigDoc(1000) });
		await frame();
		const count = container.querySelectorAll("[data-ca-canvas-node]").length;
		expect(count).toBeGreaterThan(0);
		expect(count).toBeLessThan(40);
		expect(container.querySelectorAll(".ca-canvas__edge").length).toBeLessThan(60);
	});

	it("the minimap shows every node", async () => {
		const { container } = await render(Harness, { doc });
		localStorage.removeItem("ca-canvas:minimap");
		const button = Array.from(container.querySelectorAll("button")).find(
			(b) =>
				b.getAttribute("aria-label") === "Show minimap" ||
				b.getAttribute("aria-label") === "Hide minimap"
		);
		found(button, "minimap toggle");
		if (button?.getAttribute("aria-label") === "Show minimap") {
			button.click();
			await frame();
		}
		expect(container.querySelectorAll(".ca-canvas__minimap-node").length).toBe(3);
	});

	it("draws a handle for each port of each node", async () => {
		const { container } = await render(Harness, { doc });
		expect(container.querySelectorAll(".ca-canvas__port").length).toBe(6);
		expect(await checkA11y(container)).toHaveNoViolations();
	});
});

describe("Canvas performance", () => {
	it("dragging one node re-renders that node and no other", async () => {
		const many: CanvasDoc = {
			nodes: Array.from({ length: 60 }, (_, i) => ({
				id: `n${i}`,
				x: (i % 6) * 120,
				y: Math.floor(i / 6) * 70,
				width: 100,
				height: 50,
			})),
			edges: Array.from({ length: 59 }, (_, i) => ({
				id: `e${i}`,
				fromNode: `n${i}`,
				fromPort: "out",
				toNode: `n${i + 1}`,
				toPort: "in",
			})),
		};
		const renders: Record<string, number> = {};
		const { container } = await render(Harness, { doc: many, renders });
		await frame();
		const root = q(container, "[data-ca-canvas]");
		const target = nodeEl(container, "n7");
		const shown = container.querySelectorAll("[data-ca-canvas-node]").length;
		expect(shown).toBeGreaterThan(10);
		const before = { ...renders };
		const r = target.getBoundingClientRect();
		const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
		const ev = (type: string, dx: number, el: Element) =>
			el.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					cancelable: true,
					clientX: x + dx,
					clientY: y,
					pointerId: 1,
					pointerType: "mouse",
					isPrimary: true,
					button: 0,
				})
			);
		ev("pointerdown", 0, target);
		for (let i = 1; i <= 5; i++) {
			ev("pointermove", i * 8, root);
			await frame();
		}
		ev("pointerup", 40, root);
		await frame();
		const rerendered = Object.keys(renders).filter((id) => renders[id] !== (before[id] ?? 0));
		expect(rerendered).toEqual(["n7"]);
	});
});

describe("Canvas touch", () => {
	const touch = (el: Element, type: string, id: number, x: number, y: number) =>
		el.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				cancelable: true,
				clientX: x,
				clientY: y,
				pointerId: id,
				pointerType: "touch",
				isPrimary: id === 10,
				button: 0,
			})
		);

	it("two fingers moving apart zoom in around their centre", async () => {
		const { container } = await render(Harness, { doc });
		const root = q(container, "[data-ca-canvas]");
		const r = root.getBoundingClientRect();
		const cx = r.left + 400;
		const cy = r.top + 250;
		touch(root, "pointerdown", 10, cx - 50, cy);
		touch(root, "pointerdown", 11, cx + 50, cy);
		touch(root, "pointermove", 10, cx - 100, cy);
		touch(root, "pointermove", 11, cx + 100, cy);
		touch(root, "pointerup", 10, cx - 100, cy);
		touch(root, "pointerup", 11, cx + 100, cy);
		await frame();
		expect(zoomOf(container)).toBeCloseTo(2, 2);
		// The point between the fingers stays between them.
		const [x, y] = state(container).split("|")[3].split(",").map(Number);
		expect(x + 400 * 2).toBeCloseTo(400, 0);
		expect(y + 250 * 2).toBeCloseTo(250, 0);
	});

	it("one finger on the background pans", async () => {
		const { container } = await render(Harness, { doc });
		const root = q(container, "[data-ca-canvas]");
		const r = root.getBoundingClientRect();
		touch(root, "pointerdown", 10, r.left + 600, r.top + 400);
		touch(root, "pointermove", 10, r.left + 560, r.top + 380);
		touch(root, "pointerup", 10, r.left + 560, r.top + 380);
		await frame();
		expect(state(container).split("|")[3]).toBe("-40,-20,1.000");
	});

	it("a long press opens the context menu on the node under the finger", async () => {
		const menus: { x: number; y: number; node?: string }[] = [];
		const { container } = await render(Harness, { doc, menus });
		const a = nodeEl(container, "a");
		const r = a.getBoundingClientRect();
		a.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				clientX: r.left + 20,
				clientY: r.top + 20,
				pointerId: 10,
				pointerType: "touch",
				isPrimary: true,
			})
		);
		await expect.poll(() => menus.length, { timeout: 2000 }).toBe(1);
		expect(menus[0].node).toBe("a");
	});
});

describe("Canvas pointer", () => {
	function pointer(type: string, x: number, y: number, target: Element, id = 1) {
		target.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				cancelable: true,
				composed: true,
				clientX: x,
				clientY: y,
				pointerId: id,
				pointerType: "mouse",
				isPrimary: true,
				button: 0,
			})
		);
	}
	const center = (el: Element) => {
		const r = el.getBoundingClientRect();
		return [r.left + r.width / 2, r.top + r.height / 2] as const;
	};

	it("dragging a node moves it, snapped to the grid, as one undo step", async () => {
		const { container } = await render(Harness, { doc });
		const a = nodeEl(container, "a");
		const root = q(container, "[data-ca-canvas]");
		const [x, y] = center(a);
		pointer("pointerdown", x, y, a);
		pointer("pointermove", x + 30, y + 10, root);
		pointer("pointermove", x + 83, y + 21, root);
		pointer("pointerup", x + 83, y + 21, root);
		await frame();
		expect(state(container)).toContain("a@120,64");
		await key(root, "z", { ctrlKey: true });
		expect(state(container)).toContain("a@40,40");
	});

	it("dragging the background pans the camera", async () => {
		const { container } = await render(Harness, { doc });
		const root = q(container, "[data-ca-canvas]");
		const r = root.getBoundingClientRect();
		pointer("pointerdown", r.left + 600, r.top + 400, root);
		pointer("pointermove", r.left + 650, r.top + 430, root);
		pointer("pointerup", r.left + 650, r.top + 430, root);
		await frame();
		expect(state(container).split("|")[3]).toBe("50,30,1.000");
	});

	it("a read only canvas pans on drag but does not move a node", async () => {
		const { container } = await render(Harness, { doc, readonly: true });
		const a = nodeEl(container, "a");
		const root = q(container, "[data-ca-canvas]");
		const [x, y] = center(a);
		pointer("pointerdown", x, y, a);
		pointer("pointermove", x + 50, y + 50, root);
		pointer("pointerup", x + 50, y + 50, root);
		expect(state(container)).toContain("a@40,40");
		const r = root.getBoundingClientRect();
		pointer("pointerdown", r.left + 600, r.top + 400, root, 2);
		pointer("pointermove", r.left + 640, r.top + 400, root, 2);
		pointer("pointerup", r.left + 640, r.top + 400, root, 2);
		await frame();
		expect(state(container).split("|")[3]).toBe("40,0,1.000");
	});

	it("dragging from an output handle to an input connects", async () => {
		const connects: { from: { node: string; port: string }; to: { node: string; port: string } }[] =
			[];
		const { container } = await render(Harness, { doc, connects });
		const out = q(container, '[data-ca-canvas-node="a"] [data-port="out"]');
		const into = q(container, '[data-ca-canvas-node="c"] [data-port="in"]');
		const root = q(container, "[data-ca-canvas]");
		const [x, y] = center(out);
		const [tx, ty] = center(into);
		pointer("pointerdown", x, y, out);
		pointer("pointermove", tx, ty, root);
		pointer("pointerup", tx, ty, into);
		await frame();
		expect(connects.length).toBe(1);
		expect(connects[0].to).toEqual({ node: "c", port: "in" });
	});

	it("Shift and drag on the background draws a box that selects what it touches", async () => {
		const { container } = await render(Harness, { doc });
		const root = q(container, "[data-ca-canvas]");
		const r = root.getBoundingClientRect();
		const ev = (type: string, x: number, y: number) =>
			root.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					cancelable: true,
					clientX: r.left + x,
					clientY: r.top + y,
					pointerId: 1,
					pointerType: "mouse",
					isPrimary: true,
					button: 0,
					shiftKey: true,
				})
			);
		ev("pointerdown", 20, 20);
		ev("pointermove", 480, 120);
		await frame();
		expect(container.querySelector(".ca-canvas__marquee")).not.toBeNull();
		ev("pointerup", 480, 120);
		await frame();
		expect(state(container).split("|")[0]).toBe("a,b");
		expect(container.querySelector(".ca-canvas__marquee")).toBeNull();
	});

	it("a click on the empty background clears the selection", async () => {
		const { container } = await render(Harness, { doc });
		const a = nodeEl(container, "a");
		a.focus();
		await key(a, " ");
		const root = q(container, "[data-ca-canvas]");
		const r = root.getBoundingClientRect();
		pointer("pointerdown", r.left + 600, r.top + 400, root);
		pointer("pointerup", r.left + 600, r.top + 400, root);
		await frame();
		expect(state(container).split("|")[0]).toBe("");
	});
});
