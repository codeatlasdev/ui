import { describe, expect, test } from "bun:test";
import type { Block } from "../../src/lib/content/blocks.js";
import { diffBlocks } from "../../src/lib/content/diff.js";

// #1189: what changed between two versions of a document, block by block.
const p = (id: string, text: string): Block => ({ id, type: "paragraph", text });
const run = (a: Block[], b: Block[]) => diffBlocks(a, b).map((e) => `${e.status}:${e.block.id}`);

describe("diffBlocks (#1189)", () => {
	test("same blocks are same", () => {
		expect(run([p("a", "x"), p("b", "y")], [p("a", "x"), p("b", "y")])).toEqual([
			"same:a",
			"same:b",
		]);
	});

	test("an edited block is changed and keeps its earlier version", () => {
		const out = diffBlocks([p("a", "x")], [p("a", "z")]);
		expect(out[0].status).toBe("changed");
		expect(out[0].before).toEqual(p("a", "x"));
		expect(out[0].block).toEqual(p("a", "z"));
	});

	test("added and removed blocks keep their place; a removed one shows where it was", () => {
		expect(run([p("a", "x"), p("b", "y")], [p("a", "x"), p("c", "n")])).toEqual([
			"same:a",
			"removed:b",
			"added:c",
		]);
	});

	test("a block that only changed position is moved", () => {
		expect(
			run([p("a", "x"), p("b", "y"), p("c", "z")], [p("b", "y"), p("c", "z"), p("a", "x")])
		).toEqual(["same:b", "same:c", "moved:a"]);
	});
});
