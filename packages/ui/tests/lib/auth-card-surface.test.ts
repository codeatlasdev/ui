import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// #746: the frosted AuthCard blurs only through `data-ca-blur` and has a forced-colors entry.
const src = readFileSync(
	join(import.meta.dir, "../../src/lib/components/AuthLayout/AuthCard.svelte"),
	"utf8"
);

describe("AuthCard frosted surface source (#746)", () => {
	it("never declares backdrop-filter itself", () => {
		expect(src).not.toMatch(/backdrop-filter/);
	});

	it("takes its blur from data-ca-blur", () => {
		expect(src).toMatch(/data-ca-blur=/);
	});

	it("has a forced-colors entry for the frosted card", () => {
		const block = src.match(/@media \(forced-colors: active\)\s*\{([\s\S]*?)\n\s{4}\}/)?.[1] ?? "";
		expect(block).toContain("data-surface='frosted'");
		expect(block).toMatch(/CanvasText/);
		expect(block).toMatch(/Canvas\b/);
	});
});
