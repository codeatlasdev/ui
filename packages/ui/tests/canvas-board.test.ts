import { afterAll, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	BOARD_TYPES,
	boardOps,
	DARK,
	LIGHT,
	opsToSvg,
	paletteColor,
	penNode,
	simplifyStroke,
	smoothPath,
	wrapLines,
} from "../src/lib/canvas/board/shapes.js";
import type { CanvasNode } from "../src/lib/canvas/core/types.js";
import { readableOn } from "../src/lib/utils/css-color.js";

// DOM only for this file (the XML parser); `afterAll` removes it so other unit files keep a bare Bun global.
GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const node = (o: Partial<CanvasNode> & { type: string }): CanvasNode => ({
	id: "n",
	x: 10,
	y: 20,
	width: 160,
	height: 120,
	...o,
});

function luminance(hex: string) {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const s = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};

describe("wrapLines", () => {
	const wide = (t: string, size: number) => t.length * size; // 1 em per glyph: easy to count

	it("never makes a line wider than the width, unless one word is", () => {
		const lines = wrapLines("one two three four five six", 100, 10, wide);
		for (const l of lines) expect(wide(l, 10)).toBeLessThanOrEqual(100);
		expect(lines.join(" ")).toBe("one two three four five six");
		expect(wrapLines("extraordinary", 30, 10, wide)).toEqual(["extraordinary"]);
	});

	it("keeps explicit line breaks, and an empty text has no lines", () => {
		expect(wrapLines("a\n\nb", 500, 10, wide)).toEqual(["a", "", "b"]);
		expect(wrapLines("", 500, 10, wide)).toEqual([]);
	});
});

describe("boardOps", () => {
	it("draws a sticky readable on every preset color, in both palettes", () => {
		for (const palette of [LIGHT, DARK])
			for (const color of ["1", "2", "3", "4", "5", "6"]) {
				const ops = boardOps(node({ type: "sticky", color, data: { text: "Hello" } }), palette);
				const box = ops.find((o) => o.op === "rect");
				const text = ops.find((o) => o.op === "text");
				if (box?.op !== "rect" || text?.op !== "text")
					throw new Error("sticky has a box and a text");
				expect(contrast(box.fill as string, text.color)).toBeGreaterThanOrEqual(4.5);
			}
	});

	it("keeps the text of a rect inside it and centred", () => {
		const ops = boardOps(node({ type: "rect", data: { text: "Centre me" } }), LIGHT);
		const text = ops.find((o) => o.op === "text");
		if (text?.op !== "text") throw new Error("text op");
		expect(text.align).toBe("middle");
		expect(text.x).toBe(10 + 80);
		expect(text.y).toBeGreaterThan(20);
		expect(text.y).toBeLessThan(20 + 120);
	});

	it("an ellipse is inscribed in its box", () => {
		const [e] = boardOps(node({ type: "ellipse" }), LIGHT);
		expect(e).toMatchObject({ op: "ellipse", cx: 90, cy: 80, rx: 80, ry: 60 });
	});

	it("a pen stroke is placed by its node: moving the node moves the path", () => {
		const stroke = penNode("p", [
			{ x: 100, y: 100 },
			{ x: 140, y: 120 },
			{ x: 180, y: 100 },
		]);
		const at = (n: CanvasNode) => (boardOps(n, LIGHT)[0] as { d: string }).d;
		const moved = { ...stroke, x: stroke.x + 50, y: stroke.y + 10 };
		const first = (d: string) =>
			d
				.match(/^M([\d.-]+),([\d.-]+)/)
				?.slice(1)
				.map(Number);
		expect(first(at(moved))).toEqual([
			(first(at(stroke)) as number[])[0] + 50,
			(first(at(stroke)) as number[])[1] + 10,
		]);
	});

	it("draws nothing for a type it does not own, and knows the types it does", () => {
		expect(boardOps(node({ type: "message" }), LIGHT)).toEqual([]);
		expect([...BOARD_TYPES].sort()).toEqual(["ellipse", "pen", "rect", "sticky", "text"]);
	});
});

describe("colors", () => {
	it("maps presets and hex, and falls back for anything else", () => {
		expect(paletteColor("1", LIGHT, "#000000")).toBe(LIGHT.presets[0]);
		expect(paletteColor("#abcdef", LIGHT, "#000000")).toBe("#abcdef");
		expect(paletteColor("var(--x)", LIGHT, "#123456")).toBe("#123456");
		expect(paletteColor(undefined, LIGHT, "#123456")).toBe("#123456");
	});

	it("readableOn picks the side with the higher contrast", () => {
		expect(readableOn("#000000")).toBe("#ffffff");
		expect(readableOn("#ffffff")).toBe("#000000");
		for (const c of ["#f5c542", "#7c3aed", "#808080", "#767676", "#777777"]) {
			const picked = readableOn(c);
			const other = picked === "#ffffff" ? "#000000" : "#ffffff";
			expect(contrast(c, picked)).toBeGreaterThanOrEqual(contrast(c, other));
		}
	});
});

describe("pen strokes", () => {
	it("smoothPath starts and ends at the first and last point", () => {
		const pts = [0, 0, 10, 10, 20, 0, 30, 10];
		const d = smoothPath(pts);
		expect(d.startsWith("M0,0")).toBe(true);
		expect(d.endsWith("L30,10")).toBe(true);
		expect(smoothPath([5, 5])).toBe("M5,5 h0.01");
		expect(smoothPath([])).toBe("");
	});

	it("simplifyStroke drops near points but keeps the ends", () => {
		const pts = Array.from({ length: 100 }, (_, i) => ({ x: i * 0.5, y: 0 }));
		const out = simplifyStroke(pts, 2);
		expect(out.length).toBeLessThan(40);
		expect(out[0]).toEqual(pts[0]);
		expect(out[out.length - 1]).toEqual(pts[99]);
	});

	it("penNode's box contains the stroke and its points are relative to it", () => {
		const n = penNode("p", [
			{ x: 100, y: 200 },
			{ x: 160, y: 260 },
		]);
		const [rx, ry] = (n.data as { points: number[] }).points;
		expect(n.x + rx).toBe(100);
		expect(n.y + ry).toBe(200);
		expect(n.x + n.width).toBeGreaterThan(160);
		expect(n.y + n.height).toBeGreaterThan(260);
	});
});

describe("opsToSvg", () => {
	it("is well-formed XML even when the text has markup in it", () => {
		const ops = boardOps(node({ type: "sticky", data: { text: `a < b & "c" <script>` } }), LIGHT);
		const doc = new DOMParser().parseFromString(
			`<svg xmlns="http://www.w3.org/2000/svg">${opsToSvg(ops)}</svg>`,
			"image/svg+xml"
		);
		expect(doc.querySelector("parsererror")).toBeNull();
		expect(doc.querySelector("script")).toBeNull();
		expect(doc.querySelector("text")?.textContent).toContain(`a < b & "c"`);
	});
});
