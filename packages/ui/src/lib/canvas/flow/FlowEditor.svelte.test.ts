import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-svelte";
import { checkA11y } from "../../../../tests/a11y";
import type { CanvasDoc } from "../core/types.js";
import Harness from "./FlowEditor.test.svelte";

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
/** What a person does to a native select: pick an option, which fires `input` and `change`. */
function choose(select: HTMLSelectElement, value: string) {
	select.value = value;
	select.dispatchEvent(new Event("input", { bubbles: true }));
	select.dispatchEvent(new Event("change", { bubbles: true }));
}
const out = (c: Element) => c.querySelector("[data-testid=state]")?.textContent ?? "";
const found = <T extends Element>(el: T | null | undefined, what: string): T => {
	expect(el, what).toBeTruthy();
	return el as T;
};
const q = <T extends HTMLElement = HTMLElement>(c: Element, sel: string) =>
	found(c.querySelector<T>(sel), sel);
const byLabel = (c: Element, label: string) =>
	found(
		Array.from(c.querySelectorAll<HTMLElement>("button")).find(
			(b) => b.getAttribute("aria-label") === label
		),
		label
	);

const n = (id: string, type: string, x: number, y = 0, title?: string) => ({
	id,
	type,
	x,
	y,
	width: 240,
	height: 80,
	data: title ? { title } : {},
});
const flow: CanvasDoc = {
	nodes: [
		n("t", "trigger", 0, 0, "Start"),
		n("m", "message", 400, 0, "Hello"),
		n("d", "decision", 800, 0, "Check"),
	],
	edges: [{ id: "e1", fromNode: "t", fromPort: "out", toNode: "m", toPort: "in" }],
};

afterEach(async () => {
	await page.viewport(1280, 800);
	localStorage.removeItem("ca-flow:rail");
	localStorage.removeItem("ca-canvas:minimap");
});

describe("FlowEditor palette", () => {
	it("is a 48px rail of icons that opens to names and remembers it", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, { flow, view: "map" });
		const rail = q(container, ".ca-flow__rail");
		expect(Math.round(rail.getBoundingClientRect().width)).toBe(48);
		byLabel(container, "Show block names").click();
		await frame();
		expect(rail.getBoundingClientRect().width).toBeGreaterThan(120);
		expect(JSON.parse(localStorage.getItem("ca-flow:rail") ?? "false")).toBe(true);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("opens expanded when it was left expanded", async () => {
		await page.viewport(1280, 800);
		localStorage.setItem("ca-flow:rail", "true");
		const { container } = await render(Harness, { flow, view: "map" });
		expect(q(container, ".ca-flow__rail").getAttribute("data-expanded")).toBe("");
		expect(q(container, ".ca-flow__rail-label").textContent).toBe("Trigger");
	});

	it("a click adds the block at the centre of the view, selects it and says so", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, { flow, view: "map" });
		q(container, '[data-block="message"]').click();
		await frame();
		await frame();
		const [sel, ids] = out(container).split("|");
		expect(ids.split(",").length).toBe(4);
		expect(sel).toBe("message-1");
		expect(live()).toContain("Message added");
	});

	it("a second add does not land on the first", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, { flow: { nodes: [], edges: [] }, view: "map" });
		q(container, '[data-block="trigger"]').click();
		await frame();
		q(container, '[data-block="trigger"]').click();
		await frame();
		await frame();
		const boxes = Array.from(container.querySelectorAll("[data-ca-canvas-node]")).map((e) =>
			e.getBoundingClientRect()
		);
		expect(boxes.length).toBe(2);
		expect(boxes[0].left === boxes[1].left && boxes[0].top === boxes[1].top).toBe(false);
	});

	it("the palette is one tab stop that arrows move through", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, { flow, view: "map" });
		const stops = Array.from(
			container.querySelectorAll<HTMLElement>(".ca-flow__rail button")
		).filter((b) => b.tabIndex === 0);
		expect(stops.length).toBe(1);
		stops[0].focus();
		await key(stops[0], "ArrowDown");
		expect(document.activeElement?.getAttribute("data-block")).toBe("trigger");
	});
});

describe("FlowEditor map", () => {
	it("opens on the start of the flow at a readable zoom, not on everything", async () => {
		await page.viewport(1280, 800);
		const many: CanvasDoc = {
			nodes: Array.from({ length: 40 }, (_, i) => n(`b${i}`, "message", i * 400, 0, `B${i}`)),
			edges: Array.from({ length: 39 }, (_, i) => ({
				id: `x${i}`,
				fromNode: `b${i}`,
				fromPort: "out",
				toNode: `b${i + 1}`,
				toPort: "in",
			})),
		};
		const { container } = await render(Harness, { flow: many, view: "map" });
		await frame();
		await frame();
		const zoom = Number(q(container, ".ca-canvas__zoom").textContent?.replace("%", "")) / 100;
		expect(zoom).toBeGreaterThanOrEqual(0.7);
		expect(container.querySelector('[data-ca-canvas-node="b0"]')).not.toBeNull();
	});

	it("selecting a block opens the side panel", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, { flow, view: "map" });
		const node = q(container, '[data-ca-canvas-node="m"]');
		node.focus();
		await key(node, " ");
		await frame();
		expect(out(container).startsWith("m|")).toBe(true);
		expect(q(container, "[data-testid=panel]").textContent).toBe("Editing m");
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("a valid connection by keyboard adds an edge; an input is not offered as a source", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, { flow, view: "map" });
		const m = q(container, '[data-ca-canvas-node="m"]');
		m.focus();
		await key(m, "c");
		await key(m, "Enter");
		expect(out(container).split("|")[2]).toBe("t.out>m.in,m.out>d.in");
		const t = q(container, '[data-ca-canvas-node="t"]');
		t.focus();
		await key(t, "c");
		// t.out already goes to m.in: the only target left is d.in
		await key(t, "Enter");
		expect(out(container).split("|")[2]).toBe("t.out>m.in,m.out>d.in,t.out>d.in");
	});

	it("undo brings back what Delete removed", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, { flow, view: "map" });
		const m = q(container, '[data-ca-canvas-node="m"]');
		m.focus();
		await key(m, "Delete");
		expect(out(container).split("|")[1]).toBe("t,d");
		byLabel(container, "Undo").click();
		await frame();
		await frame();
		expect(out(container).split("|")[1]).toBe("t,m,d");
	});

	it("draws a badge for a block with a problem and lists the count", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, {
			flow,
			view: "map",
			validate: () => [{ nodeId: "d", message: "No exit" }],
		});
		expect(q(container, '[data-ca-canvas-node="d"] .ca-flow__badge')).toBeTruthy();
		expect(q(container, ".ca-flow__issues").textContent).toContain("1 problem");
		expect(q(container, '[data-ca-canvas-node="d"]').getAttribute("aria-label")).toContain(
			"No exit"
		);
		q(container, ".ca-flow__issues").click();
		await frame();
		expect(out(container).startsWith("d|")).toBe(true);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("auto layout puts each block to the right of what feeds it", async () => {
		await page.viewport(1280, 800);
		const scattered: CanvasDoc = {
			...flow,
			nodes: flow.nodes.map((b, i) => ({ ...b, x: 0, y: i * 20 })),
		};
		const { container } = await render(Harness, {
			flow: {
				...scattered,
				edges: [
					...scattered.edges,
					{ id: "e2", fromNode: "m", fromPort: "out", toNode: "d", toPort: "in" },
				],
			},
			view: "map",
			layout: "layered",
		});
		byLabel(container, "Fit the start of the flow").click();
		await frame();
		await frame();
		const x = (id: string) =>
			q(container, `[data-ca-canvas-node="${id}"]`).getBoundingClientRect().left;
		expect(x("t")).toBeLessThan(x("m"));
		expect(x("m")).toBeLessThan(x("d"));
	});
});

describe("FlowEditor list view", () => {
	it("is the editor under 900px, with the same blocks and outputs", async () => {
		await page.viewport(390, 844);
		const { container } = await render(Harness, { flow });
		await frame();
		expect(container.querySelector("[data-ca-canvas]")).toBeNull();
		const rows = Array.from(container.querySelectorAll(".ca-flow__row")).map(
			(r) => r.querySelector(".ca-flow__row-title")?.textContent
		);
		expect(rows).toEqual(["Start", "Hello", "Check"]);
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("lists connections as links and removes one", async () => {
		await page.viewport(390, 844);
		const { container } = await render(Harness, { flow });
		await frame();
		expect(q(container, '[data-row="t"] .ca-flow__link-go').textContent).toBe("Hello");
		byLabel(container, "Disconnect from Hello").click();
		await frame();
		expect(out(container).split("|")[2]).toBe("");
	});

	it("connects through a select of the valid targets only", async () => {
		await page.viewport(390, 844);
		const { container } = await render(Harness, { flow });
		await frame();
		const select = q<HTMLSelectElement>(container, '[data-row="m"] select');
		const options = Array.from(select.options)
			.filter((o) => o.value)
			.map((o) => o.textContent?.trim());
		expect(options).toEqual(["Check"]);
		choose(select, select.options[1].value);
		await frame();
		await frame();
		expect(out(container).split("|")[2]).toBe("t.out>m.in,m.out>d.in");
	});

	it("removing a row keeps focus on a row, never the body", async () => {
		await page.viewport(390, 844);
		const { container } = await render(Harness, { flow });
		await frame();
		byLabel(container, "Remove Hello").click();
		await frame();
		await frame();
		expect(document.activeElement).not.toBe(document.body);
		expect(container.contains(document.activeElement)).toBe(true);
	});

	it("adds a block from the form and selects it", async () => {
		await page.viewport(390, 844);
		const { container } = await render(Harness, { flow: { nodes: [], edges: [] } });
		await frame();
		expect(container.textContent).toContain("No blocks yet");
		const add = q<HTMLSelectElement>(container, "[data-add] select");
		choose(add, "trigger");
		await frame();
		Array.from(container.querySelectorAll("button"))
			.find((b) => b.textContent?.trim() === "Add")
			?.click();
		await frame();
		await frame();
		expect(out(container).split("|")[1]).toBe("trigger-1");
	});

	it("the map on a small screen only reads: no palette, no connect", async () => {
		await page.viewport(390, 844);
		const { container } = await render(Harness, { flow, view: "map" });
		await frame();
		expect(container.querySelector(".ca-flow__rail")).toBeNull();
		const m = q(container, '[data-ca-canvas-node="m"]');
		m.focus();
		await key(m, "Delete");
		await key(m, "c");
		expect(out(container).split("|")[1]).toBe("t,m,d");
		expect(container.textContent).toContain("read only");
		expect(container.querySelector(".ca-canvas__minimap")).toBeNull();
		expect(byLabel(container, "Fit to view")).toBeTruthy();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("the map and the list show the same blocks and edges", async () => {
		await page.viewport(1280, 800);
		const { container } = await render(Harness, { flow, view: "map" });
		const onMap = Array.from(container.querySelectorAll("[data-ca-canvas-node]"))
			.map((e) => (e as HTMLElement).dataset.caCanvasNode)
			.sort();
		const edges = container.querySelectorAll(".ca-canvas__edge").length;
		await page.viewport(390, 844);
		const list = await render(Harness, { flow, view: "list" });
		await frame();
		const inList = Array.from(list.container.querySelectorAll("[data-row]"))
			.map((e) => (e as HTMLElement).dataset.row)
			.sort();
		expect(inList).toEqual(onMap);
		expect(list.container.querySelectorAll(".ca-flow__link").length).toBe(edges);
	});
});
