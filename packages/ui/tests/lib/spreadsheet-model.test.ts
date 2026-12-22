import { describe, expect, it } from "bun:test";
import {
	boundsOf,
	moveActive,
	nextCell,
	parseTsv,
	parseValue,
	toTsv,
} from "../../src/lib/components/DataTable/spreadsheet-model.js";
import { planPaste } from "../../src/lib/components/DataTable/spreadsheet-paste.js";

const size = { rows: 10, cols: 4 };

describe("moveActive", () => {
	it("moves one cell with the arrows and stops at the edges", () => {
		expect(moveActive({ row: 2, col: 1 }, "ArrowDown", size)).toEqual({ row: 3, col: 1 });
		expect(moveActive({ row: 2, col: 1 }, "ArrowUp", size)).toEqual({ row: 1, col: 1 });
		expect(moveActive({ row: 2, col: 1 }, "ArrowRight", size)).toEqual({ row: 2, col: 2 });
		expect(moveActive({ row: 2, col: 1 }, "ArrowLeft", size)).toEqual({ row: 2, col: 0 });
		expect(moveActive({ row: 0, col: 0 }, "ArrowUp", size)).toEqual({ row: 0, col: 0 });
		expect(moveActive({ row: 9, col: 3 }, "ArrowRight", size)).toEqual({ row: 9, col: 3 });
		expect(moveActive({ row: 9, col: 3 }, "ArrowDown", size)).toEqual({ row: 9, col: 3 });
	});

	it("Ctrl with an arrow jumps to the edge", () => {
		expect(moveActive({ row: 2, col: 1 }, "ArrowDown", size, { ctrl: true })).toEqual({
			row: 9,
			col: 1,
		});
		expect(moveActive({ row: 2, col: 1 }, "ArrowLeft", size, { ctrl: true })).toEqual({
			row: 2,
			col: 0,
		});
	});

	it("Home and End go to the row's ends, with Ctrl to the grid's corners", () => {
		expect(moveActive({ row: 5, col: 2 }, "Home", size)).toEqual({ row: 5, col: 0 });
		expect(moveActive({ row: 5, col: 2 }, "End", size)).toEqual({ row: 5, col: 3 });
		expect(moveActive({ row: 5, col: 2 }, "Home", size, { ctrl: true })).toEqual({
			row: 0,
			col: 0,
		});
		expect(moveActive({ row: 5, col: 2 }, "End", size, { ctrl: true })).toEqual({ row: 9, col: 3 });
	});

	it("PageUp and PageDown move by a page of rows, clamped", () => {
		expect(moveActive({ row: 2, col: 1 }, "PageDown", size, { page: 5 })).toEqual({
			row: 7,
			col: 1,
		});
		expect(moveActive({ row: 7, col: 1 }, "PageDown", size, { page: 5 })).toEqual({
			row: 9,
			col: 1,
		});
		expect(moveActive({ row: 2, col: 1 }, "PageUp", size, { page: 5 })).toEqual({ row: 0, col: 1 });
	});

	it("ignores other keys", () => {
		expect(moveActive({ row: 2, col: 1 }, "a", size)).toEqual({ row: 2, col: 1 });
	});
});

describe("nextCell", () => {
	it("goes along the row, then to the first cell of the next row", () => {
		expect(nextCell({ row: 2, col: 1 }, size)).toEqual({ row: 2, col: 2 });
		expect(nextCell({ row: 2, col: 3 }, size)).toEqual({ row: 3, col: 0 });
	});

	it("goes back to the end of the previous row", () => {
		expect(nextCell({ row: 2, col: 2 }, size, true)).toEqual({ row: 2, col: 1 });
		expect(nextCell({ row: 2, col: 0 }, size, true)).toEqual({ row: 1, col: 3 });
	});

	it("stays at the first and last cell of the grid", () => {
		expect(nextCell({ row: 9, col: 3 }, size)).toEqual({ row: 9, col: 3 });
		expect(nextCell({ row: 0, col: 0 }, size, true)).toEqual({ row: 0, col: 0 });
	});
});

describe("boundsOf", () => {
	it("orders two corners whichever way they were picked", () => {
		expect(boundsOf({ row: 4, col: 3 }, { row: 1, col: 0 })).toEqual({
			r0: 1,
			r1: 4,
			c0: 0,
			c1: 3,
		});
	});
});

describe("parseTsv", () => {
	it("splits rows on newlines and cells on tabs", () => {
		expect(parseTsv("a\tb\nc\td")).toEqual([
			["a", "b"],
			["c", "d"],
		]);
		expect(parseTsv("a\tb\r\nc\td")).toEqual([
			["a", "b"],
			["c", "d"],
		]);
	});

	it("drops the one trailing newline a spreadsheet adds, keeps inner blanks", () => {
		expect(parseTsv("a\tb\n")).toEqual([["a", "b"]]);
		expect(parseTsv("a\t\tc")).toEqual([["a", "", "c"]]);
		expect(parseTsv("a\n\nb")).toEqual([["a"], [""], ["b"]]);
	});

	it("reads quoted cells with tabs, newlines and doubled quotes", () => {
		expect(parseTsv('"a\tb"\t"line1\nline2"\t"say ""hi"""')).toEqual([
			["a\tb", "line1\nline2", 'say "hi"'],
		]);
	});

	it("is empty for empty text", () => {
		expect(parseTsv("")).toEqual([]);
	});
});

describe("toTsv", () => {
	it("joins with tabs and newlines, quoting what would break the shape", () => {
		expect(
			toTsv([
				["a", "b"],
				["c", "d"],
			])
		).toBe("a\tb\nc\td");
		expect(toTsv([["a\tb", 'say "hi"', "x\ny"]])).toBe('"a\tb"\t"say ""hi"""\t"x\ny"');
	});

	it("round-trips through parseTsv", () => {
		const m = [
			["a\tb", "", 'q"q'],
			["1", "2\n3", "4"],
		];
		expect(parseTsv(toTsv(m))).toEqual(m);
	});
});

describe("parseValue", () => {
	it("keeps text as it is", () => {
		expect(parseValue(" a b ", "text")).toEqual({ ok: true, value: " a b " });
		expect(parseValue("", "text")).toEqual({ ok: true, value: "" });
	});

	it("reads numbers with a dot or a decimal comma; empty clears", () => {
		expect(parseValue("12.5", "number")).toEqual({ ok: true, value: 12.5 });
		expect(parseValue(" -3,25 ", "number")).toEqual({ ok: true, value: -3.25 });
		expect(parseValue("1e3", "number")).toEqual({ ok: true, value: 1000 });
		expect(parseValue("", "number")).toEqual({ ok: true, value: null });
	});

	it("rejects what is not a finite number", () => {
		expect(parseValue("abc", "number")).toEqual({ ok: false });
		expect(parseValue("1,2,3", "number")).toEqual({ ok: false });
		expect(parseValue("Infinity", "number")).toEqual({ ok: false });
	});
});

describe("planPaste", () => {
	const cols = [
		{ type: "text" as const },
		{ type: "number" as const },
		{ type: "text" as const, readonly: true },
		{ type: "number" as const },
	];

	it("writes the block from the top-left of the selection", () => {
		const { edits, skipped } = planPaste(cols, 5, { r0: 1, r1: 1, c0: 0, c1: 0 }, [
			["a", "2"],
			["b", "3"],
		]);
		expect(edits).toEqual([
			{ row: 1, col: 0, value: "a" },
			{ row: 1, col: 1, value: 2 },
			{ row: 2, col: 0, value: "b" },
			{ row: 2, col: 1, value: 3 },
		]);
		expect(skipped).toBe(0);
	});

	it("clips what falls past the last row or column", () => {
		const { edits } = planPaste(cols, 2, { r0: 1, r1: 1, c0: 3, c1: 3 }, [
			["1", "9"],
			["2", "9"],
		]);
		expect(edits).toEqual([{ row: 1, col: 3, value: 1 }]);
	});

	it("skips read-only columns and values the column cannot hold, and counts them", () => {
		const { edits, skipped } = planPaste(cols, 3, { r0: 0, r1: 0, c0: 0, c1: 0 }, [
			["a", "x", "r", "4"],
		]);
		expect(edits).toEqual([
			{ row: 0, col: 0, value: "a" },
			{ row: 0, col: 3, value: 4 },
		]);
		expect(skipped).toBe(2);
	});

	it("fills a larger selection with a single pasted value", () => {
		const { edits } = planPaste(cols, 5, { r0: 0, r1: 1, c0: 0, c1: 1 }, [["7"]]);
		expect(edits).toEqual(
			[
				{ row: 0, col: 1, value: 7 },
				{ row: 1, col: 1, value: 7 },
				{ row: 0, col: 0, value: "7" },
				{ row: 1, col: 0, value: "7" },
			].sort((a, b) => a.row - b.row || a.col - b.col)
		);
	});
});
