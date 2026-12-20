import { describe, expect, it } from "bun:test";
import { kb } from "../../scripts/size-format.ts";

// #1553: a conflict resolution turned the template into literal text, and every line of `bun run size`
// printed `$(n / 1024).toFixed(2)kB` instead of the size.
describe("size report formatting (#1553)", () => {
	it("prints kibibytes with two decimals", () => {
		expect(kb(1536)).toBe("1.50 kB");
		expect(kb(47876)).toBe("46.75 kB");
	});
});
