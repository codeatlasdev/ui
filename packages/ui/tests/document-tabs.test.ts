import { describe, expect, it } from "bun:test";
import {
	clampIndex,
	type DocumentTab,
	dropResult,
	neighbour,
	stripKey,
} from "../src/lib/components/DocumentTabs/document-tabs.ts";

const tabs: DocumentTab[] = [
	{ id: "a", label: "a", pinned: true },
	{ id: "b", label: "b", pinned: true },
	{ id: "c", label: "c" },
	{ id: "d", label: "d" },
];

describe("document tab rules (#1805)", () => {
	it("keeps a moved tab inside its pinned or unpinned run", () => {
		expect(clampIndex(tabs, 0, false)).toBe(2);
		expect(clampIndex(tabs, 9, false)).toBe(3);
		expect(clampIndex(tabs, 3, true)).toBe(1);
		expect(clampIndex(tabs, 0, true)).toBe(0);
	});

	it("lands a tab from another strip after the pinned ones, up to the end slot", () => {
		expect(clampIndex(tabs, 0, true, true)).toBe(2);
		expect(clampIndex(tabs, 4, false, true)).toBe(4);
	});

	it("maps keys: Alt+arrows follow the reading direction, a bare arrow is focus", () => {
		const key = (k: string, altKey = false) => ({ key: k, altKey, ctrlKey: false, metaKey: false });
		expect(stripKey(key("ArrowRight", true), false)).toBe("forward");
		expect(stripKey(key("ArrowRight", true), true)).toBe("back");
		expect(stripKey(key("ArrowLeft", true), true)).toBe("forward");
		expect(stripKey(key("ArrowRight"), false)).toBeNull();
		expect(stripKey(key("Backspace"), false)).toBe("close");
		expect(stripKey({ ...key("Backspace"), metaKey: true }, false)).toBeNull();
	});

	it("turns a drop into a clamped reorder, a move from another strip, or nothing", () => {
		const drop = (from: string, fi: number, ti: number) => ({
			id: "x",
			data: undefined,
			from: { container: from, index: fi },
			to: { container: "s", index: ti },
		});
		expect(dropResult(tabs, "s", drop("s", 3, 0))).toEqual({
			reorder: { id: "x", from: 3, to: 2 },
		});
		expect(dropResult(tabs, "s", drop("s", 2, 0))).toBeNull();
		expect(dropResult(tabs, "s", drop("o", 1, 0))).toEqual({
			move: { id: "x", from: { strip: "o", index: 1 }, to: { strip: "s", index: 2 } },
		});
	});

	it("hands over to the next tab, else the previous, else none", () => {
		expect(neighbour(tabs, "b")).toBe("c");
		expect(neighbour(tabs, "d")).toBe("c");
		expect(neighbour([tabs[0]], "a")).toBeUndefined();
	});
});
