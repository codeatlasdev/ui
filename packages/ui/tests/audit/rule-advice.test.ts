import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { rules } from "../../src/lib/rules/index.ts";

const LIB = join(import.meta.dir, "../../src/lib");
/** A stylesheet with everything it imports: what an app has after `init`. */
function sheet(file: string): string {
	const css = readFileSync(join(LIB, "styles", file), "utf8");
	return (
		css + [...css.matchAll(/@import url\('\.\/([^']+)'\)/g)].map((m) => sheet(m[1])).join("\n")
	);
}

// #2725: an agent put `.ca-text-num` on a total, as the rule said, and nothing changed: global.css has no such class.
describe("what a rule advises", () => {
	it("works with global.css alone, or names the stylesheet it needs", () => {
		const css = sheet("global.css");
		const silent = rules.flatMap((r) =>
			[...r.fix.matchAll(/`\.(ca-text-[\w-]+)`/g)]
				.filter(([, name]) => !css.includes(`.${name}`) && !r.fix.includes("type-roles.css"))
				.map(([, name]) => `${r.id}: .${name}`)
		);
		expect(silent).toEqual([]);
	});
});
