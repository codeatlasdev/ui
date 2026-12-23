import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";

// #2684: the row of segments added 12 px to a 24 px line, so a TimeField was 38 px tall beside a Select of 30 or 36.
// The control height is the shell's to set.
const css = readFileSync(
	new URL("../../src/lib/components/Date/date.css", import.meta.url),
	"utf8"
);

describe("the height of DateField and TimeField (#2684)", () => {
	it("comes from the shell: the segment row adds no block padding", () => {
		const rules = [...css.matchAll(/\.ca-date__input\s*\{([^}]*)\}/g)].map((m) => m[1]);
		expect(rules.length).toBeGreaterThan(0);
		const added = rules.flatMap((r) => [
			...r.matchAll(/padding(?:-block[\w-]*|-top|-bottom)?:\s*([^;]+)/g),
		]);
		expect(added.map((m) => m[1]).filter((v) => !/^0(\s|$)/.test(v))).toEqual([]);
	});
});
