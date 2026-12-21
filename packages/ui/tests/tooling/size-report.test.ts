import { describe, expect, it } from "bun:test";
import { ENTRIES, RUNTIME } from "../../scripts/size-entries.ts";
import { line, nextLimits, over } from "../../scripts/size-report.ts";
import limits from "../../size-limit.json" with { type: "json" };

const row = (name: string, size: number, limit?: number) => ({ name, size, limit, top: [] });

describe("size budget (#2149)", () => {
	it("says how far over, what weighs and the exact number a raise needs", () => {
		const text = line({
			...row("./rules", 22218, 22081),
			top: [{ module: "dist/rules/code.js", bytes: 9000 }],
		});
		expect(text).toContain("137 B over the limit of 22081 B");
		expect(text).toContain("9000 B  dist/rules/code.js");
		expect(text).toContain('"./rules": 23329');
	});

	it("is exact at the limit and never prints two equal numbers as a failure", () => {
		expect(over(row("a", 100, 100))).toBe(false);
		expect(over(row("a", 101, 100))).toBe(true);
		expect(line(row("a", 101, 100))).toContain("101 B, 1 B over the limit of 100 B");
		expect(over(row("new", 10))).toBe(true);
	});

	it("--update lowers and records, never raises, and drops an entry that is gone", () => {
		const rows = [row("shrunk", 1000, 2000), row("over", 3000, 2000), row("new", 100)];
		expect(nextLimits(rows, "update")).toEqual({ shrunk: 1050, over: 2000, new: 105 });
		expect(nextLimits(rows, "init").over).toBe(3150);
	});

	it("counts the Svelte runtime in one entry only, and has one limit per entry", () => {
		expect(ENTRIES.filter((e) => e.svelte === "bundled")).toEqual([RUNTIME]);
		const inline = "inline: theme init script (default theme)";
		expect(Object.keys(limits).sort()).toEqual([...ENTRIES.map((e) => e.name), inline].sort());
	});
});
